const project_image_input = document.getElementById("datasetImage");
const project_image_label = document.getElementById("datasetImageLabel");
project_image_input.addEventListener("change", function () {
  if (this.files && this.files.length > 0) {
    const fileName = this.files[0].name;
    project_image_label.textContent = fileName;
  } else {
    project_image_label.textContent = "Choose file...";
  }
});
function UpdateTable() {
  fetch("/project_manager/projects", {
    method: "GET",
    headers: {
      "Content-Type": "application/json"
    }
  })
    .then(response => response.json())
    .then(data => {
      const tableBody = document.querySelector("#projectTable tbody");
      tableBody.innerHTML = "";
      data.data.projects.forEach(project => {
        const newRow = document.createElement("tr");
        newRow.innerHTML = `
                    <td class="text-wrap" style="word-wrap: break-word; width: 200px;">${project.project_name}</td>
                    <td><img src="${project.project_image_url}" alt="${project.project_name}" style="width: 100px; height: 100px;"></td>
                    <td class="text-wrap" style="word-wrap: break-word; width: 400px;">${project.project_description}</td>
                    <td>${project.num_datasets}</td>
                    <td>${project.num_trainings}</td>
                    <td class="text-wrap" style="word-wrap: break-word; width: 200px;">${new Date(
          project.created_at
        ).toLocaleDateString()}</td>

                    <td><button class="mt-2 btn-danger btn" onclick="RemoveProject(this)">Delete</button></td>
                `;
        tableBody.appendChild(newRow);
      });
    });
}

document.getElementById("projectForm").addEventListener("submit", function (e) {
  e.preventDefault();
  const formData = new FormData()
  formData.append("project_name", document.getElementById("projectName").value);
  formData.append("project_description", document.getElementById("projectDescription").value);
  formData.append("project_image", document.getElementById("datasetImage").files[0]);
  const xhr = new XMLHttpRequest();
  xhr.open("POST", "/project_manager/projects", true);
  xhr.send(formData);
  xhr.onreadystatechange = function () {
    if (xhr.readyState === 4) {
      if (xhr.status === 200) {
        const response = JSON.parse(xhr.responseText);
        if (response.status) {
          project_image_label.textContent = "Choose file...";
          document.getElementById("projectForm").reset();
          UpdateTable();
          Swal.fire({
            title: "Success",
            text: "Project added successfully",
            type: "success",
            showConfirmButton: true
          });
        } else {
          Swal.fire({
            title: "Error",
            text: "Failed to add project",
            type: "error",
            showConfirmButton: true
          });
        }
      }
    }
  };

});

function RemoveProject(button) {
  const row = button.parentElement.parentElement;
  const projectName = row.children[0].innerText;
  Swal.fire({
    title: "Are you sure?",
    text: "Do you want to delete this project?",
    icon: "warning",
    type: "warning",
    showCancelButton: true,
    confirmButtonColor: "#3085d6",
    cancelButtonColor: "#d33",
    confirmButtonText: "Yes, delete it!"
  }).then((result) => {
    if (result.value) {
      fetch("/project_manager/projects/" + projectName, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          project_name: projectName
        })
      })
        .then(response => response.json())
        .then(data => {
          if (data.status) {
            UpdateTable();
            Swal.fire({
              title: "Success",
              text: "Project deleted successfully",
              type: "success",
              showConfirmButton: false
            });
          } else {
            Swal.fire({
              title: "Error",
              text: "Failed to delete project",
              type: "error",
              showConfirmButton: false
            });
          }
        });
    }
  });
}

UpdateTable();
