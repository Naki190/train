var epoch_training_images = {};
var training_images = [];
var current_index = 0;

function normalizeImageUrl(path) {
  if (!path) return "";
  const normalized = String(path).replace(/\\/g, "/");
  if (/^(https?:|data:|blob:)/i.test(normalized)) {
    return normalized;
  }
  return "/" + normalized.replace(/^\/+/, "");
}

function make_image_training(data) {
  const epochSelector = document.getElementById("epochSelector");
  const current_epoch = epochSelector.value;
  epochSelector.innerHTML = "";

  const rawEpochs = Array.isArray(data?.epochs) ? data.epochs : [];
  const epoch_list = [...rawEpochs].sort((a, b) => {
    if (a === "Test") return 1;
    if (b === "Test") return -1;
    return Number(a) - Number(b);
  });

  epoch_list.forEach(epoch => epochSelector.add(new Option(epoch, String(epoch))));

  const epochStrings = epoch_list.map(e => String(e));
  if (current_epoch && epochStrings.includes(String(current_epoch))) {
    epochSelector.value = String(current_epoch);
  } else if (epochStrings.length > 0) {
    // Default to latest available epoch if previous epoch was pruned
    epochSelector.value = epochStrings[epochStrings.length - 1];
  }

  epoch_training_images = data?.images || {};
  epochSelector.onchange = initData;
  initData();
}

function initData() {
  let displayedImage = document.getElementById("displayedImage");
  let allImagesDiv = document.getElementById("allImages");
  let imageInfoDiv = document.getElementById("imageInfo");
  let epochSelector = document.getElementById("epochSelector");
  const selectedEpoch = epochSelector.value;
  if (selectedEpoch && Array.isArray(epoch_training_images[selectedEpoch])) {
    training_images = epoch_training_images[selectedEpoch].map(normalizeImageUrl);
    createThumbnails();
    updateThumbnailHighlight();
    if (training_images.length > 0) {
      current_index = 0;
      displayedImage.src = training_images[current_index];
      updateImageInfo(current_index);
    } else {
      displayedImage.src = "";
      imageInfoDiv.innerHTML = "No images for this epoch.";
    }
  } else {
    training_images = [];
    allImagesDiv.innerHTML = "";
    displayedImage.src = "";
    imageInfoDiv.innerHTML = "Select an epoch to view images.";
  }
}

function prevImage() {
  if (training_images.length > 0) {
    current_index =
      (current_index - 1 + training_images.length) % training_images.length;
    updateDisplay();
  }
}

function nextImage() {
  if (training_images.length > 0) {
    current_index = (current_index + 1) % training_images.length;
    updateDisplay();
  }
}

function createThumbnails() {
  let allImagesDiv = document.getElementById("allImages");
  allImagesDiv.innerHTML = "";
  training_images.forEach((imgSrc, index) => {
    let thumbnailDiv = document.createElement("div");
    thumbnailDiv.className = "thumbnail";
    let img = document.createElement("img");
    img.src = imgSrc;
    img.alt = `Thumbnail ${index + 1}`;
    let label = document.createElement("div");
    label.className = "label";
    label.textContent = `Image ${index + 1}`;
    thumbnailDiv.appendChild(img);
    thumbnailDiv.appendChild(label);
    thumbnailDiv.onclick = () => showOneImage(index);
    allImagesDiv.appendChild(thumbnailDiv);
  });
}

function showOneImage(index) {
  current_index = index;
  updateDisplay();
}

function updateDisplay() {
  let displayedImage = document.getElementById("displayedImage");
  displayedImage.src = training_images[current_index];
  updateThumbnailHighlight();
  scrollToThumbnail();
  updateImageInfo(current_index);
}

function updateThumbnailHighlight() {
  let allImagesDiv = document.getElementById("allImages");
  allImagesDiv.querySelectorAll(".thumbnail").forEach((thumbnail, index) => {
    thumbnail.classList.toggle("selected", index === current_index);
  });
}

function scrollToThumbnail() {
  let allImagesDiv = document.getElementById("allImages");
  let selectedThumbnail = allImagesDiv.children[current_index];
  if (selectedThumbnail) {
    selectedThumbnail.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "center"
    });
  }
}

function updateImageInfo(index) {
  let imageName = String(training_images[index] || "").split(/[\\/]/).pop();
  let imageInfoDiv = document.getElementById("imageInfo");
  imageInfoDiv.innerHTML = `
    <p><strong>Image Name:</strong> ${imageName}</p>
    <p><strong>Index:</strong> ${index + 1} of ${training_images.length}</p>
  `;
}
