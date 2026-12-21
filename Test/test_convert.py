from test_models import CustomModel
import torch
# class ResNetFeatureExtractor(torch.nn.Module):
#     def __init__(self):
#         super(ResNetFeatureExtractor, self).__init__()
#         resnet18 = models.resnet18(pretrained=True)
#         self.feature_extractor = torch.nn.Sequential(*list(resnet18.children())[:-1])  # Remove FC layer
#         self.fc = resnet18.fc  # Fully connected layer

#     def forward(self, x):
#         feature_map = self.feature_extractor(x)  # Feature map (before flattening)
#         flattened_features = feature_map.view(feature_map.size(0), -1)  # Flatten to (batch_size, 512)
#         last_layer_output = self.fc(flattened_features)  # Classification output (batch_size, 1000)
#         return feature_map, last_layer_output

# # Instantiate model
# model = ResNetFeatureExtractor()
# model.eval()  # Set to evaluation mode
num_classes = 2
model = CustomModel(model_name="small", num_classes=num_classes, feature_extract=False).get_model("data/GreenToolTrainLogs/BigError3/weights/best.pth")


# Example input tensor
dummy_input = torch.randn(1, 3, 224, 224)

# Run the model once to verify outputs
feature_map, last_layer_output = model(dummy_input,True)


torch.onnx.export(
    model,                     # Model to export
    dummy_input,               # Example input
    "resnet18_features.onnx",  # Output ONNX filename
    export_params=True,        # Store trained weights
    opset_version=11,          # ONNX version
    do_constant_folding=True,  # Optimize the model
    input_names=['input'],     # Input name
    output_names=['feature_map', 'last_layer'],  # Output names
    dynamic_axes={'input': {0: 'batch_size'}, 'feature_map': {0: 'batch_size'}, 'last_layer': {0: 'batch_size'}}  # Dynamic batch size
)