document.addEventListener("DOMContentLoaded", () => {
  const uploadArea = document.getElementById("uploadArea");
  const browseBtn = document.getElementById("browseBtn");
  const uploadBtn = document.getElementById("topUploadBtn");
  const fileInput = document.getElementById("fileInput");
  const sampleItems = document.querySelectorAll("[data-sample-src]");

  const WORKSPACE_URL = "/remove-bg";
  const STORAGE_KEY = "uploadedImage";

  function showMessage(message) {
    console.log(message);
  }

  function isValidImage(file) {
    return file && file.type && file.type.startsWith("image/");
  }

  function goToWorkspace(imageDataUrl) {
    localStorage.setItem(STORAGE_KEY, imageDataUrl);
    window.location.href = WORKSPACE_URL;
  }

  function handleFile(file) {
    if (!isValidImage(file)) {
      showMessage("Vui lòng chọn file ảnh hợp lệ.");
      return;
    }

    const reader = new FileReader();
    reader.onload = function (event) {
      const imageDataUrl = event.target.result;
      goToWorkspace(imageDataUrl);
    };
    reader.readAsDataURL(file);
  }

  function openFilePicker() {
    if (fileInput) {
      fileInput.click();
    }
  }

  if (browseBtn) {
    browseBtn.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      openFilePicker();
    });
  }

  if (uploadBtn) {
    uploadBtn.addEventListener("click", (event) => {
      event.preventDefault();
      openFilePicker();
    });
  }

  if (uploadArea) {
    uploadArea.addEventListener("click", () => {
      openFilePicker();
    });

    uploadArea.addEventListener("dragover", (event) => {
      event.preventDefault();
      uploadArea.classList.add("ring-2", "ring-primary");
    });

    uploadArea.addEventListener("dragleave", () => {
      uploadArea.classList.remove("ring-2", "ring-primary");
    });

    uploadArea.addEventListener("drop", (event) => {
      event.preventDefault();
      uploadArea.classList.remove("ring-2", "ring-primary");

      const file = event.dataTransfer.files[0];
      handleFile(file);
    });
  }

  if (fileInput) {
    fileInput.addEventListener("change", (event) => {
      const file = event.target.files[0];
      handleFile(file);
      fileInput.value = "";
    });
  }

  if (sampleItems.length > 0) {
    sampleItems.forEach((item) => {
      item.addEventListener("click", () => {
        const src = item.getAttribute("data-sample-src");
        if (!src) return;

        fetch(src)
            .then((response) => response.blob())
            .then((blob) => {
              const reader = new FileReader();
              reader.onloadend = function () {
                goToWorkspace(reader.result);
              };
              reader.readAsDataURL(blob);
            })
            .catch((error) => {
              console.error("Không thể tải sample image:", error);
            });
      });
    });
  }
});