"""
Models, Squeeze-and-Excitation Attention, Evidential Dirichlet Head,
Type-II ML Bayes + Annealed KL Loss, and Field-Robustness Augmentations.
"""

import random
import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
from PIL import Image, ImageDraw
from torchvision import models, transforms


class SEBlock1D(nn.Module):
    """
    Squeeze-and-Excitation channel attention block (Section 3.2):
      z_c = GAP(u_c)
      s = sigmoid(W_2 * ReLU(W_1 * z)), reduction ratio r = 4
    """

    def __init__(self, channels: int, reduction: int = 4):
        super().__init__()
        hidden = max(8, channels // reduction)
        self.fc1 = nn.Linear(channels, hidden, bias=True)
        self.fc2 = nn.Linear(hidden, channels, bias=True)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        # x shape: (B, C) after global average pooling
        s = torch.sigmoid(self.fc2(F.relu(self.fc1(x))))
        return x * s


class EvidentialMobileNetV3Small(nn.Module):
    """
    Proposed System (Section 3.2 & 3.3):
    MobileNetV3-Small backbone (h-swish + inverted residuals + native SE)
    + explicit SE channel-attention refinement (r=4)
    + single-pass Evidential Dirichlet classification head.
    Outputs raw logits z; evidence e = Softplus(z), alpha = e + 1, u = K / sum(alpha).
    """

    def __init__(self, num_classes: int = 6, pretrained: bool = True, dropout_p: float = 0.2):
        super().__init__()
        weights = models.MobileNet_V3_Small_Weights.IMAGENET1K_V1 if pretrained else None
        backbone = models.mobilenet_v3_small(weights=weights)
        self.features = backbone.features
        self.avgpool = backbone.avgpool
        # MobileNetV3-Small outputs 576 channels from features -> avgpool
        in_features = 576
        self.se_refine = SEBlock1D(in_features, reduction=4)
        self.proj = nn.Sequential(
            nn.Linear(in_features, 512),
            nn.Hardswish(inplace=True),
            nn.Dropout(p=dropout_p),
            nn.Linear(512, num_classes),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        x = self.features(x)
        x = self.avgpool(x)
        x = torch.flatten(x, 1)
        x = self.se_refine(x)
        logits = self.proj(x)
        return logits


class SoftmaxMobileNetV3Small(nn.Module):
    """Baseline A & Baseline C (when mc_dropout=True at eval)."""

    def __init__(self, num_classes: int = 6, pretrained: bool = True, dropout_p: float = 0.2):
        super().__init__()
        weights = models.MobileNet_V3_Small_Weights.IMAGENET1K_V1 if pretrained else None
        net = models.mobilenet_v3_small(weights=weights)
        net.classifier[2] = nn.Dropout(p=dropout_p)
        net.classifier[3] = nn.Linear(net.classifier[3].in_features, num_classes)
        self.net = net

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.net(x)


class SoftmaxEfficientNetB0(nn.Module):
    """Baseline B: EfficientNet-B0 higher-capacity mobile benchmark."""

    def __init__(self, num_classes: int = 6, pretrained: bool = True):
        super().__init__()
        weights = models.EfficientNet_B0_Weights.IMAGENET1K_V1 if pretrained else None
        net = models.efficientnet_b0(weights=weights)
        net.classifier[1] = nn.Linear(net.classifier[1].in_features, num_classes)
        self.net = net

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.net(x)


def logits_to_evidential_outputs(logits: torch.Tensor) -> tuple[torch.Tensor, torch.Tensor, torch.Tensor, torch.Tensor]:
    """
    Converts raw logits z into:
      evidence e = softplus(z) >= 0
      alpha = e + 1
      probs p_hat = alpha / S
      uncertainty u = K / S
    """
    evidence = F.softplus(logits)
    alpha = evidence + 1.0
    strength = torch.sum(alpha, dim=-1, keepdim=True)
    probs = alpha / strength
    num_classes = logits.shape[-1]
    uncertainty = float(num_classes) / strength.squeeze(-1)
    return evidence, alpha, probs, uncertainty


class EvidentialDirichletLoss(nn.Module):
    """
    Type-II Maximum Likelihood Bayes Risk + Annealed KL Divergence Regularizer (Section 3.3):
      L = L_Bayes(y, alpha) + lambda_t * KL[ D(p | alpha_tilde) || D(p | 1) ]
    """

    def __init__(self, num_classes: int = 6, warmup_epochs: int = 5):
        super().__init__()
        self.num_classes = num_classes
        self.warmup_epochs = max(1, warmup_epochs)

    @staticmethod
    def _kl_divergence(alpha_tilde: torch.Tensor) -> torch.Tensor:
        K = alpha_tilde.shape[-1]
        ones = torch.ones((1, K), dtype=alpha_tilde.dtype, device=alpha_tilde.device)
        sum_alpha = torch.sum(alpha_tilde, dim=-1, keepdim=True)
        first_term = (
            torch.lgamma(sum_alpha)
            - torch.lgamma(alpha_tilde).sum(dim=-1, keepdim=True)
            + torch.lgamma(ones).sum(dim=-1, keepdim=True)
            - torch.lgamma(ones.sum(dim=-1, keepdim=True))
        )
        second_term = (
            (alpha_tilde - ones)
            .mul(torch.digamma(alpha_tilde) - torch.digamma(sum_alpha))
            .sum(dim=-1, keepdim=True)
        )
        return (first_term + second_term).squeeze(-1)

    def forward(self, logits: torch.Tensor, targets: torch.Tensor, epoch: int) -> torch.Tensor:
        y_onehot = F.one_hot(targets, num_classes=self.num_classes).float()
        _, alpha, _, _ = logits_to_evidential_outputs(logits)
        S = torch.sum(alpha, dim=-1, keepdim=True)

        # Type-II ML expected cross-entropy under Dirichlet prior
        l_bayes = torch.sum(y_onehot * (torch.digamma(S) - torch.digamma(alpha)), dim=-1)

        # Mask out correct class evidence and penalize misleading evidence on wrong classes
        alpha_tilde = y_onehot + (1.0 - y_onehot) * alpha
        kl = self._kl_divergence(alpha_tilde)

        lambda_t = min(1.0, float(epoch + 1) / float(self.warmup_epochs))
        return torch.mean(l_bayes + lambda_t * kl)


class RandomShadowAndGlare:
    """
    Synthesizes realistic natural-field sun glints and canopy shadowing (Section 4.1).
    """

    def __init__(self, p: float = 0.35):
        self.p = p

    def __call__(self, img: Image.Image) -> Image.Image:
        if random.random() > self.p:
            return img
        arr = np.asarray(img, dtype=np.float32)
        h, w, _ = arr.shape
        mask_img = Image.new("L", (w, h), 0)
        draw = ImageDraw.Draw(mask_img)

        # Random polygon shadow or bright sun-glint patch
        x1, y1 = random.randint(0, w // 2), random.randint(0, h // 2)
        x2, y2 = random.randint(w // 2, w), random.randint(h // 2, h)
        pts = [
            (x1, y1),
            (x2, random.randint(0, h // 2)),
            (x2, y2),
            (random.randint(0, w // 2), y2),
        ]
        draw.polygon(pts, fill=255)
        mask = (np.asarray(mask_img, dtype=np.float32) / 255.0)[..., None]

        if random.random() < 0.5:
            # Shadow darkening
            factor = random.uniform(0.55, 0.80)
            arr = arr * (1.0 - mask) + (arr * factor) * mask
        else:
            # Sun-glint highlight
            boost = random.uniform(25.0, 60.0)
            arr = arr * (1.0 - mask) + np.clip(arr + boost, 0, 255) * mask

        return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))


def get_transforms() -> tuple[transforms.Compose, transforms.Compose]:
    train_tf = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.RandomHorizontalFlip(p=0.5),
        transforms.RandomVerticalFlip(p=0.5),
        transforms.RandomAffine(degrees=30),
        transforms.ColorJitter(brightness=0.2, contrast=0.2, saturation=0.2),
        RandomShadowAndGlare(p=0.35),
        transforms.RandomApply([transforms.GaussianBlur(kernel_size=3, sigma=(0.1, 1.5))], p=0.25),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
    ])

    eval_tf = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
    ])
    return train_tf, eval_tf
