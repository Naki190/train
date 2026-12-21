# IMS AI Tool

This repository provides instructions for building and deploying the IMS AI Tool Docker images, including both the base image and the application image.

---

## **Build Base Image**

### **1. Build Docker Base Image**
1. **Build the base image**:  
   ```bash
   docker build -f docker/Dockerfile.base -t ims_ai_tool_base .
   ```
2. **Test Env (Optional)**
    ```bash
    docker run --gpus all -v ./data:/data -v $(pwd)/../Training:/Training -p 8080:8080 -p 8005:8005 -it ims_ai_tool_base  bash
    ```
3. **Run Test App (Optional)**
    ```bash
    docker run --gpus all -v ./data:/data -v $(pwd)/../Training:/Training -p 8080:8080 -p 8005:8005 -d ims_ai_tool_base sh -c "cd /Training && ./run_all.sh"
    ```


### **2. Push To Docker Hub**
1. **Rename Image**
    ```bash
    docker tag ims_ai_tool_base haok61bkhn/ims_ai_tool:window```
    ```
2. **Login**
    ```bash
    docker login
    ```
3. **Push**
    ```bash
    docker push haok61bkhn/ims_ai_tool:window
    ```

## **Deploy**
1. **Build Image**
    ```bash
    docker build -f docker/Dockerfile.deploy -t ims_ai_tool:deploy .
    ```

2. **Test Container**
    ```bash
    docker run --gpus all -v ./data:/data -p 8080:8080 -p 8005:8005 -it ims_ai_tool:deploy  bash
    ```

3. **Run Container**
    ```
    bash
    docker run --gpus all -d -v ./data:/data -p 8080:8080 -p 8005:8005 ims_ai_tool:deploy
    ```
