import onnxruntime as ort
import numpy as np

def check_available_providers():
    model_file = "..\\weights\\reader_tool\\text_detection.onnx"
    # Get list of available providers
    available_providers = ort.get_available_providers()
    print("Available Providers:", available_providers)
    
    # Check if CUDA is available
    if 'CUDAExecutionProvider' in available_providers:
        print("CUDA is available for ONNX Runtime")
        
        # Get CUDA device properties
        cuda_provider_options = {
            "device_id": 0,
            "arena_extend_strategy": "kNextPowerOfTwo",
            "gpu_mem_limit": 2 * 1024 * 1024 * 1024,
            "cudnn_conv_algo_search": "EXHAUSTIVE",
            "do_copy_in_default_stream": True,
        }
        
        # Create a small test tensor
        test_data = np.random.randn(1, 3, 224, 224).astype(np.float32)
        
        # Try running on GPU
        session_options = ort.SessionOptions()
        session = ort.InferenceSession(
            model_file,  # No model needed for provider check
            sess_options=session_options,
            providers=['CUDAExecutionProvider'],
            provider_options=[cuda_provider_options]
        )
        print("Successfully initialized CUDA provider")
        
    else:
        print("CUDA is not available, falling back to CPU")
        print("CPU Provider Options:", ort.get_all_provider_options()['CPUExecutionProvider'])

if __name__ == "__main__":
    check_available_providers()
