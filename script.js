const container = document.querySelector('#container');
const toggleBtn = document.querySelector('#toggleBtn');

let isSignIn = false;

toggleBtn.addEventListener('click', () => {
  isSignIn = !isSignIn;

  if (isSignIn) {
    container.classList.add('active');
    toggleBtn.textContent = 'Sign Up';
  } else {
    container.classList.remove('active');
    toggleBtn.textContent = 'Sign In';
  }
});
