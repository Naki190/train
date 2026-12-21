
document.getElementById('btn-plc-connect').addEventListener('click', function () {
  const btn = this;
  const is_connect = btn.innerText != 'Connect';
  const com = document.getElementById('plc_com').value;
  const baudrate = document.getElementById('plc_baudrate').value;
  const timeout = document.getElementById('plc_timeout').value;
  const data = {
    com: com,
    baudrate: baudrate,
    timeout: timeout,
  };
  if (is_connect) {
    fetch('/disconnect_plc', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
    })
      .then(response => response.json())
      .then(data => {
        if (data.status) {
          btn.innerText = 'Connect';
          Swal.fire({
            title: 'Success',
            text: 'PLC Disconnected',
            type: 'success',
            showConfirmButton: false
          });
        }
      })
      .catch((error) => {
        swal({
          title: 'Error',
          text: 'PLC Disconnected',
          type: 'error',
          showConfirmButton: false
        });
      });
  }
  else {
    fetch('/connect_plc', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    })
      .then(response => response.json())
      .then(data => {
        if (data.status) {
          btn.innerText = 'Disconnect';
          Swal.fire({
            title: 'Success',
            text: 'PLC Connected',
            type: 'success',
            showConfirmButton: false
          });
        }
      })
      .catch((error) => {
        swal({
          title: 'Error',
          text: 'PLC Disconnected',
          type: 'error',
          showConfirmButton: false
        });
      });
  }
});




// get the plc config
function getPlcConfig() {
  console.log('Get PLC Config');
  fetch('/plc_config')
    .then(response => response.json())
    .then(data => {
      if (data.status) {
        const config = data.data;
        // set option id= plc_com 
        document.getElementById('plc_com').value = config.com;
        document.getElementById('plc_baudrate').value = config.baudrate;
        document.getElementById('plc_timeout').value = config.timeout;
        if (config.is_connected) {
          document.getElementById('btn-plc-connect').innerText = 'Disconnect';
        } else {
          document.getElementById('btn-plc-connect').innerText = 'Connect';
        }

      }
      else {
        document.getElementById('btn-plc-connect').innerText = 'Connect';
        document.getElementById('plc_com').value = '';
        document.getElementById('plc_baudrate').value = '';
        document.getElementById('plc_timeout').value = '';
      }
    })
    .catch(error => {
      console.error('Error:', error);
    });

}
document.getElementById('btn-camera-connect').addEventListener('click', function () {
  const btn = this;
  const is_connect = btn.innerText != 'Connect';
  const cameraType = document.getElementById('cameraSelect').value;
  const camera_height = document.getElementById('camera_height').value;
  const camera_width = document.getElementById('camera_width').value;
  const camera_color = document.getElementById('inputColor').value;
  const data = {
    camera_type: cameraType == 1 ? 'USB' : 'FLIR',
    camera_height: camera_height,
    camera_width: camera_width,
    camera_color: camera_color,
  };
  if (is_connect) {
    fetch('/disconnect_camera', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
    })
      .then(response => response.json())
      .then(data => {
        if (data.status) {
          btn.innerText = 'Connect';
          Swal.fire({
            title: 'Success',
            text: 'Camera Disconnected',
            type: 'success',
            showConfirmButton: false
          });
        }
      })
      .catch((error) => {
        Swal.fire({
          title: 'Error',
          text: 'Camera Disconnected',
          type: 'error',
          showConfirmButton: false
        });
      });
  }
  else {
    fetch('/connect_camera', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    })
      .then(response => response.json())
      .then(data => {
        if (data.status) {
          btn.innerText = 'Disconnect';
          Swal.fire({
            title: 'Success',
            text: 'Camera Connected',
            type: 'success',
            showConfirmButton: false
          });
        }
      })
      .catch((error) => {
        swal({
          title: 'Error',
          text: 'Camera Disconnected',
          type: 'error',
          showConfirmButton: false
        });
      });
  }
});

function getCameraConfig() {
  console.log('Get Cams Config');
  fetch('/camera_config')
    .then(response => response.json())
    .then(data => {
      if (data.status) {
        const config = data.data;
        document.getElementById('inputColor').value = config.camera_color;
        document.getElementById('cameraSelect').value = config.camera_type == 'USB' ? 1 : 2;
        document.getElementById('camera_height').value = config.camera_height;
        document.getElementById('camera_width').value = config.camera_width;
        if (config.is_connected) {
          document.getElementById('btn-camera-connect').innerText = 'Disconnect';
        }
        else {
          document.getElementById('btn-camera-connect').innerText = 'Connect';
        }
      }
      else {
        document.getElementById('btn-camera-connect').innerText = 'Connect';
        document.getElementById('cameraSelect').value = 'USB';
        document.getElementById('camera_height').value = '1080';
        document.getElementById('camera_width').value = '1920';
      }
    })
    .catch(error => {
      console.error('Error:', error);
    });
};




getPlcConfig();
getCameraConfig();