

document.getElementById('btn-login')
    .addEventListener('click', async function(event) {
      event.preventDefault();
      const email = document.getElementById('exampleEmail').value;
      const password = document.getElementById('examplePassword').value;
      if (email === '' || password === '') {
        Swal.fire({
          title: 'Login Failed',
          text: 'Please enter email and password',
          type: 'error',
          confirmButtonText: 'OK'
        });
        return;
      }
      const formData = new URLSearchParams();
      formData.append('username', email);
      formData.append('password', password);

      try {
        const response = await fetch('/login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: formData,
        });

        const data = await response.json();

        if (response.ok) {
          localStorage.setItem('access_token', data.access_token);
          localStorage.setItem('token_type', data.token_type);
          localStorage.setItem('token_expiry', data.data.expiredAt);
          document.cookie = `access_token=${data.access_token}; path=/;`;
          document.cookie = `token_type=${data.token_type}; path=/;`;
          document.cookie = `token_expiry=${data.data.expiredAt}; path=/;`;
          Swal.fire({
            title: 'Login successful',
            text: 'You are now logged in as Admin',
            type: 'success',
            showConfirmButton: false,
          });
          // sleep 1.5s
          setTimeout(() => {
            window.location.href = '/';
          }, 1500);


        } else {
          Swal.fire({
            title: 'Login Failed',
            text: 'Invalid email or password',
            type: 'error',
            confirmButtonText: 'OK'
          });
        }
      } catch (error) {
        console.error('Error during login:', error);
      }
    });

document.getElementById('examplePassword').addEventListener('keypress', function(event) {
  if (event.key === 'Enter') {
    event.preventDefault();
    document.getElementById('btn-login').click();
  }
});
