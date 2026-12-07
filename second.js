
const toast = document.getElementById('toast');

let toastTimer;

function notify(message) {
  toast.textContent = message;
  toast.classList.add('show');

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
  }, 2600);
}

// Claim or release portions
document.querySelectorAll('.portion').forEach(button => {

  button.addEventListener('click', () => {

    const claimed = button.classList.toggle('claimed');
    const number = button.dataset.index;

    if (claimed) {

      button.innerHTML = `
        <span class="number">${number}</span>
        <span class="tick">✓</span>✓
      `;

      button.setAttribute(
        'aria-label',
        `Release portion ${number}`
      );

      notify(`Portion ${number} claimed`);

    } else {

      button.textContent = '＋';

      button.setAttribute(
        'aria-label',
        `Claim portion ${number}`
      );

      notify(`Portion ${number} released`);
    }
const total = document.querySelectorAll(
  '.portion.claimed'
).length;

// Update number of portions
document.getElementById('claimCount').textContent =
  `${total} ${total === 1 ? 'Portion' : 'Portions'}`;

// Calculate payment (₦16,500 per portion)
const pricePerPortion = 16500;
const amount = total * pricePerPortion;

// Update payment amount
document.getElementById('paidAmount').textContent =
  'NGN ' + amount.toLocaleString('en-NG');
   
  });

});

// Confirm payment
document.getElementById('confirmNgozi')
.addEventListener('click', function() {

  document.getElementById('ngoziStatus').textContent =
    '✓ Confirmed';

  document.getElementById('ngoziStatus')
    .classList.remove('pending');

  this.textContent = '✓ Approved';
  this.disabled = true;

  notify('Ngozi O. payment confirmed');

});

// View payment proof
document.querySelectorAll('.proof').forEach(button => {

  button.addEventListener('click', () => {

    notify(`${button.dataset.proof} preview would open here`);

  });

});

// Invite members
document.getElementById('inviteBtn')
.addEventListener('click', async () => {

  const link = window.location.href;

  try {

    await navigator.clipboard.writeText(link);

    notify('Group link copied to clipboard');

  } catch {

    notify('Copy this page URL to invite your group');

  }

});

// Create new share
document.getElementById('newShareBtn')
.addEventListener('click', () => {

  const name = prompt('What item would you like to share?');

  if (name && name.trim()) {

    notify(`New share started: ${name.trim()}`);

  }

});

// Group selector
document.getElementById('groupSelect')
.addEventListener('click', () => {

  notify('Group selector opened');

});

// Sidebar navigation
document.querySelectorAll('.nav button').forEach(button => {

  button.addEventListener('click', () => {

    document.querySelectorAll('.nav button')
      .forEach(item => item.classList.remove('active'));

    button.classList.add('active');

    notify(`${button.textContent.trim()} selected`);

  });

});
