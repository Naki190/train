import requests

def download_file(url, output_path):
    print(f"Downloading file from {url}...")
    with requests.get(url, stream=True) as response:
        response.raise_for_status()  
        with open(output_path, 'wb') as file:
            for chunk in response.iter_content(chunk_size=8192):
                file.write(chunk)
    print(f"File successfully downloaded to {output_path}")

# Example usage
url = "https://github.com/haok61bkhn/PublicModels/releases/download/IMS_AI_MODEL/weights.zip"
output_path = "./weights.zip"

# download_file(url, output_path)
