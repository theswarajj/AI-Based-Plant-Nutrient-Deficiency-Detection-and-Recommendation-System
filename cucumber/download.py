# pip install timm torch
import timm
import torch

# Downloads ImageNet-pretrained EfficientNet-B3 (4 classes: Healthy, N, K, NK)
model = timm.create_model("efficientnet_b3.ra2_in1k", pretrained=True, num_classes=4)

# Save a local copy
torch.save(model.state_dict(), "efficientnet_b3_pretrained.pth")
print("Model downloaded and saved.")