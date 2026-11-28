# pip install timm torch
import timm
import torch

# ConvNeXt-Tiny was the best backbone on your cucumber and tomato data.
# ConvNeXt-Small is larger; with ~9 coffee classes it is worth comparing against Tiny.
MODELS = [
    "convnext_tiny.fb_in1k",
    "convnext_small.fb_in1k",
]

for name in MODELS:
    print(f"Downloading {name} ...")
    model = timm.create_model(name, pretrained=True)  # ImageNet weights; head is replaced later
    torch.save(model.state_dict(), name.split(".")[0] + "_imagenet.pth")
    print(f"  saved {name.split('.')[0]}_imagenet.pth")

print("Done. The weights are also cached by timm, so training will not download them again.")