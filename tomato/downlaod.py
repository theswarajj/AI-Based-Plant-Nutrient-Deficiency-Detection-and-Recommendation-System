# pip install timm torch
import timm
import torch

# Downloads ImageNet-pretrained ConvNeXt-Tiny (4 classes: healthy, K, N, N_K)
model = timm.create_model("convnext_tiny.fb_in1k", pretrained=True, num_classes=4)

# Save a local copy
torch.save(model.state_dict(), "convnext_tiny_pretrained_tomato.pth")
print("Model downloaded and saved.")