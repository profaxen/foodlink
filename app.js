// Firebase Configuration (Replace with your own)
const firebaseConfig = {
  apiKey: "AIzaSyATD894klbtuI_v6BZKroNr2iWK-X1e5xU",
  authDomain: "foodlink-firebase-project.firebaseapp.com",
  projectId: "foodlink-firebase-project",
  storageBucket: "foodlink-firebase-project.firebasestorage.app",
  messagingSenderId: "670115472727",
  appId: "1:670115472727:web:f69cd69c2659d6331e8a12",
  measurementId: "G-NHFHYM0JYZ"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

// Global Variables
let currentUser = null;
let currentUserData = null;
let currentLocation = null;
let allFoodPosts = [];
let unsubscribeListeners = [];

// Initialize App
auth.onAuthStateChanged(async (user) => {
  if (user) {
    currentUser = user;
    await loadUserData();
    showApp();
  } else {
    currentUser = null;
    currentUserData = null;
    showAuth();
  }
});

// Close Firebase Notice
function closeFirebaseNotice() {
  document.getElementById('firebase-notice').style.display = 'none';
}

// Auth Functions
function showAuth() {
  document.getElementById('auth-container').classList.remove('hidden');
  document.getElementById('app-container').classList.add('hidden');
  document.getElementById('navbar').classList.add('hidden');
}

function showApp() {
  document.getElementById('auth-container').classList.add('hidden');
  document.getElementById('app-container').classList.remove('hidden');
  document.getElementById('navbar').classList.remove('hidden');
  
  if (currentUserData) {
    if (currentUserData.userType === 'donor') {
      document.getElementById('donor-menu').classList.remove('hidden');
      document.getElementById('receiver-menu').classList.add('hidden');
      showPage('donor-dashboard');
    } else {
      document.getElementById('receiver-menu').classList.remove('hidden');
      document.getElementById('donor-menu').classList.add('hidden');
      showPage('receiver-dashboard');
    }
  }
}

function showAuthPage(page) {
  if (page === 'login') {
    document.getElementById('login-page').classList.remove('hidden');
    document.getElementById('signup-page').classList.add('hidden');
  } else {
    document.getElementById('signup-page').classList.remove('hidden');
    document.getElementById('login-page').classList.add('hidden');
  }
}

async function handleLogin(event) {
  event.preventDefault();
  const email = document.getElementById('login-email').value;
  const password = document.getElementById('login-password').value;
  
  try {
    await auth.signInWithEmailAndPassword(email, password);
    showToast('Login successful!', 'success');
  } catch (error) {
    showToast(error.message, 'error');
  }
}

async function handleSignup(event) {
  event.preventDefault();
  const name = document.getElementById('signup-name').value;
  const email = document.getElementById('signup-email').value;
  const password = document.getElementById('signup-password').value;
  const phone = document.getElementById('signup-phone').value;
  const userType = document.querySelector('input[name="userType"]:checked').value;
  
  try {
    const userCredential = await auth.createUserWithEmailAndPassword(email, password);
    await db.collection('users').doc(userCredential.user.uid).set({
      name,
      email,
      phone,
      userType,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    showToast('Account created successfully!', 'success');
  } catch (error) {
    showToast(error.message, 'error');
  }
}

async function logout() {
  try {
    // Unsubscribe from all listeners
    unsubscribeListeners.forEach(unsubscribe => unsubscribe());
    unsubscribeListeners = [];
    
    await auth.signOut();
    showToast('Logged out successfully', 'success');
  } catch (error) {
    showToast(error.message, 'error');
  }
}

// User Data Functions
async function loadUserData() {
  try {
    const doc = await db.collection('users').doc(currentUser.uid).get();
    if (doc.exists) {
      currentUserData = { id: doc.id, ...doc.data() };
      updateUIWithUserData();
      setupRealtimeListeners();
    }
  } catch (error) {
    showToast('Error loading user data', 'error');
  }
}

function updateUIWithUserData() {
  if (currentUserData.userType === 'donor') {
    document.getElementById('donor-name').textContent = currentUserData.name;
  } else {
    document.getElementById('receiver-name').textContent = currentUserData.name;
  }
  
  // Update profile form
  document.getElementById('profile-name').value = currentUserData.name;
  document.getElementById('profile-email').value = currentUserData.email;
  document.getElementById('profile-phone').value = currentUserData.phone || '';
  document.getElementById('profile-type').value = currentUserData.userType;
}

async function handleUpdateProfile(event) {
  event.preventDefault();
  const name = document.getElementById('profile-name').value;
  const phone = document.getElementById('profile-phone').value;
  
  try {
    await db.collection('users').doc(currentUser.uid).update({
      name,
      phone
    });
    currentUserData.name = name;
    currentUserData.phone = phone;
    updateUIWithUserData();
    showToast('Profile updated successfully!', 'success');
  } catch (error) {
    showToast(error.message, 'error');
  }
}

// Page Navigation
function showPage(pageId) {
  const pages = document.querySelectorAll('.page');
  pages.forEach(page => page.classList.add('hidden'));
  document.getElementById(pageId).classList.remove('hidden');
  
  // Load page data
  if (pageId === 'donor-dashboard') {
    loadDonorStats();
  } else if (pageId === 'receiver-dashboard') {
    loadReceiverStats();
  } else if (pageId === 'my-posts') {
    loadMyPosts();
  } else if (pageId === 'manage-requests') {
    loadRequestsForDonor();
  } else if (pageId === 'browse-food') {
    loadAvailableFood();
  } else if (pageId === 'my-requests') {
    loadMyRequests();
  } else if (pageId === 'notifications') {
    loadNotifications();
  } else if (pageId === 'post-food') {
    // Prefill contact
    document.getElementById('food-contact').value = currentUserData.phone || '';
  }
  
  // Close mobile menu if open
  const navMenu = document.getElementById('navbar-menu');
  if (navMenu.classList.contains('active')) {
    navMenu.classList.remove('active');
  }
}

function toggleMobileMenu() {
  const navMenu = document.getElementById('navbar-menu');
  navMenu.classList.toggle('active');
}

// Geolocation Functions
function getCurrentLocation(context) {
  if ('geolocation' in navigator) {
    const statusElement = context === 'post' ? 
      document.getElementById('location-status') : null;
    
    if (statusElement) {
      statusElement.textContent = 'Getting location...';
    }
    
    navigator.geolocation.getCurrentPosition(
      (position) => {
        currentLocation = {
          lat: position.coords.latitude,
          lng: position.coords.longitude
        };
        
        if (context === 'post') {
          document.getElementById('food-lat').value = currentLocation.lat;
          document.getElementById('food-lng').value = currentLocation.lng;
          statusElement.textContent = '✓ Location captured';
        } else if (context === 'browse') {
          loadAvailableFood();
          showToast('Location updated', 'success');
        }
      },
      (error) => {
        const message = 'Location access denied. Please enter manually.';
        if (statusElement) {
          statusElement.textContent = message;
          statusElement.style.color = 'var(--color-error)';
        }
        showToast(message, 'error');
      },
      {
        enableHighAccuracy: true,
        timeout: 5000,
        maximumAge: 0
      }
    );
  } else {
    showToast('Geolocation not supported', 'error');
  }
}

// Calculate distance using Haversine formula
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth's radius in km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function toRad(degrees) {
  return degrees * (Math.PI / 180);
}

// Food Post Functions
async function handlePostFood(event) {
  event.preventDefault();
  
  const title = document.getElementById('food-title').value;
  const description = document.getElementById('food-description').value;
  const quantity = document.getElementById('food-quantity').value;
  const foodType = document.getElementById('food-type').value;
  const expiryDate = document.getElementById('food-expiry').value;
  const pickupTime = document.getElementById('food-pickup').value;
  const address = document.getElementById('food-address').value;
  const lat = document.getElementById('food-lat').value;
  const lng = document.getElementById('food-lng').value;
  const contactPhone = document.getElementById('food-contact').value;
  const imageUrl = document.getElementById('food-image').value;
  
  if (!lat || !lng) {
    showToast('Please get your location or enter it manually', 'error');
    return;
  }
  
  try {
    await db.collection('foodPosts').add({
      donorId: currentUser.uid,
      donorName: currentUserData.name,
      title,
      description,
      quantity,
      foodType,
      expiryDate,
      pickupTime,
      location: {
        lat: parseFloat(lat),
        lng: parseFloat(lng),
        address: address || ''
      },
      contactPhone,
      imageUrl: imageUrl || '',
      status: 'active',
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    
    showToast('Food posted successfully!', 'success');
    document.getElementById('post-food-form').reset();
    document.getElementById('location-status').textContent = '';
    showPage('my-posts');
  } catch (error) {
    showToast(error.message, 'error');
  }
}

async function loadMyPosts() {
  const container = document.getElementById('my-posts-list');
  container.innerHTML = '<div class="loading"></div>';
  
  try {
    const snapshot = await db.collection('foodPosts')
      .where('donorId', '==', currentUser.uid)
      .orderBy('createdAt', 'desc')
      .get();
    
    if (snapshot.empty) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">📦</div>
          <h3>No posts yet</h3>
          <p>Create your first food donation post</p>
          <button class="btn btn--primary" onclick="showPage('post-food')">Post Food</button>
        </div>
      `;
      return;
    }
    
    container.innerHTML = '';
    snapshot.forEach(doc => {
      const post = { id: doc.id, ...doc.data() };
      container.innerHTML += createFoodCard(post, 'donor');
    });
  } catch (error) {
    container.innerHTML = `<p class="text-secondary">Error loading posts</p>`;
    showToast(error.message, 'error');
  }
}

async function loadAvailableFood() {
  const container = document.getElementById('browse-food-list');
  container.innerHTML = '<div class="loading"></div>';
  
  try {
    const snapshot = await db.collection('foodPosts')
      .where('status', '==', 'active')
      .orderBy('createdAt', 'desc')
      .get();
    
    if (snapshot.empty) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">🍽️</div>
          <h3>No food available</h3>
          <p>Check back later for new donations</p>
        </div>
      `;
      return;
    }
    
    allFoodPosts = [];
    snapshot.forEach(doc => {
      const post = { id: doc.id, ...doc.data() };
      if (post.donorId !== currentUser.uid) {
        // Calculate distance if location is available
        if (currentLocation && post.location) {
          post.distance = calculateDistance(
            currentLocation.lat,
            currentLocation.lng,
            post.location.lat,
            post.location.lng
          );
        }
        allFoodPosts.push(post);
      }
    });
    
    // Sort by distance if available
    if (currentLocation) {
      allFoodPosts.sort((a, b) => (a.distance || 999) - (b.distance || 999));
    }
    
    filterFood();
  } catch (error) {
    container.innerHTML = `<p class="text-secondary">Error loading food</p>`;
    showToast(error.message, 'error');
  }
}

function filterFood() {
  const container = document.getElementById('browse-food-list');
  const typeFilter = document.getElementById('food-type-filter').value;
  const searchQuery = document.getElementById('search-food').value.toLowerCase();
  
  let filteredPosts = allFoodPosts;
  
  // Filter by type
  if (typeFilter !== 'all') {
    filteredPosts = filteredPosts.filter(post => 
      post.foodType === typeFilter || post.foodType === 'Both'
    );
  }
  
  // Filter by search
  if (searchQuery) {
    filteredPosts = filteredPosts.filter(post => 
      post.title.toLowerCase().includes(searchQuery) ||
      post.description.toLowerCase().includes(searchQuery)
    );
  }
  
  if (filteredPosts.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">🔍</div>
        <h3>No results found</h3>
        <p>Try adjusting your filters</p>
      </div>
    `;
    return;
  }
  
  container.innerHTML = '';
  filteredPosts.forEach(post => {
    container.innerHTML += createFoodCard(post, 'receiver');
  });
}

function createFoodCard(post, userType) {
  const distanceBadge = post.distance ? 
    `<span class="food-badge distance">${post.distance.toFixed(1)} km away</span>` : '';
  
  const foodTypeEmoji = post.foodType === 'Veg' ? '🥗' : 
                        post.foodType === 'Non-Veg' ? '🍗' : '🍽️';
  
  const imageSection = post.imageUrl ? 
    `<img src="${post.imageUrl}" alt="${post.title}" class="food-card-image">` :
    `<div class="food-card-image">${foodTypeEmoji}</div>`;
  
  let actions = '';
  if (userType === 'donor') {
    actions = `
      <button class="btn btn--secondary btn--sm" onclick="openEditModal('${post.id}')">
        ✏️ Edit
      </button>
      <button class="btn btn--secondary btn--sm" onclick="confirmDelete('${post.id}', 'post')">
        🗑️ Delete
      </button>
    `;
  } else {
    actions = `
      <button class="btn btn--primary" onclick="openRequestModal('${post.id}')">
        📨 Request Food
      </button>
    `;
  }
  
  return `
    <div class="food-card">
      ${imageSection}
      <div class="food-card-content">
        <div class="food-card-header">
          <div>
            <h3>${post.title}</h3>
            <span class="food-badge">${post.foodType}</span>
          </div>
          ${distanceBadge}
        </div>
        <p class="text-secondary">${post.description}</p>
        <div class="food-card-info">
          <div>👤 ${post.donorName}</div>
          <div>📦 ${post.quantity}</div>
          <div>📅 Expires: ${post.expiryDate}</div>
          <div>🕒 Pickup: ${post.pickupTime}</div>
          ${post.location.address ? `<div>📍 ${post.location.address}</div>` : ''}
        </div>
        <div class="food-card-actions">
          ${actions}
        </div>
      </div>
    </div>
  `;
}

async function openEditModal(postId) {
  try {
    const doc = await db.collection('foodPosts').doc(postId).get();
    if (!doc.exists) {
      showToast('Post not found', 'error');
      return;
    }
    
    const post = doc.data();
    document.getElementById('edit-post-id').value = postId;
    document.getElementById('edit-title').value = post.title;
    document.getElementById('edit-description').value = post.description;
    document.getElementById('edit-quantity').value = post.quantity;
    document.getElementById('edit-type').value = post.foodType;
    document.getElementById('edit-expiry').value = post.expiryDate;
    document.getElementById('edit-pickup').value = post.pickupTime;
    document.getElementById('edit-address').value = post.location.address || '';
    document.getElementById('edit-contact').value = post.contactPhone;
    document.getElementById('edit-image').value = post.imageUrl || '';
    
    document.getElementById('edit-modal').classList.remove('hidden');
  } catch (error) {
    showToast(error.message, 'error');
  }
}

async function handleEditFood(event) {
  event.preventDefault();
  
  const postId = document.getElementById('edit-post-id').value;
  const title = document.getElementById('edit-title').value;
  const description = document.getElementById('edit-description').value;
  const quantity = document.getElementById('edit-quantity').value;
  const foodType = document.getElementById('edit-type').value;
  const expiryDate = document.getElementById('edit-expiry').value;
  const pickupTime = document.getElementById('edit-pickup').value;
  const address = document.getElementById('edit-address').value;
  const contactPhone = document.getElementById('edit-contact').value;
  const imageUrl = document.getElementById('edit-image').value;
  
  try {
    const doc = await db.collection('foodPosts').doc(postId).get();
    const currentData = doc.data();
    
    await db.collection('foodPosts').doc(postId).update({
      title,
      description,
      quantity,
      foodType,
      expiryDate,
      pickupTime,
      'location.address': address,
      contactPhone,
      imageUrl,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    
    showToast('Post updated successfully!', 'success');
    closeModal('edit-modal');
    loadMyPosts();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

function confirmDelete(id, type) {
  const modal = document.getElementById('confirm-modal');
  const title = document.getElementById('confirm-title');
  const message = document.getElementById('confirm-message');
  const actionBtn = document.getElementById('confirm-action-btn');
  
  if (type === 'post') {
    title.textContent = 'Delete Food Post';
    message.textContent = 'Are you sure you want to delete this food post? This will also delete all related requests.';
    actionBtn.onclick = () => deletePost(id);
  } else if (type === 'request') {
    title.textContent = 'Delete Request';
    message.textContent = 'Are you sure you want to delete this request?';
    actionBtn.onclick = () => deleteRequest(id);
  } else if (type === 'notification') {
    title.textContent = 'Delete Notification';
    message.textContent = 'Are you sure you want to delete this notification?';
    actionBtn.onclick = () => deleteNotification(id);
  }
  
  modal.classList.remove('hidden');
}

async function deletePost(postId) {
  try {
    // Delete all requests for this post
    const requestsSnapshot = await db.collection('requests')
      .where('postId', '==', postId)
      .get();
    
    const batch = db.batch();
    requestsSnapshot.forEach(doc => {
      batch.delete(doc.ref);
    });
    
    // Delete the post
    batch.delete(db.collection('foodPosts').doc(postId));
    
    await batch.commit();
    
    showToast('Post deleted successfully', 'success');
    closeModal('confirm-modal');
    loadMyPosts();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

// Request Functions
function openRequestModal(postId) {
  const post = allFoodPosts.find(p => p.id === postId);
  if (!post) return;
  
  document.getElementById('request-post-id').value = postId;
  document.getElementById('request-donor-id').value = post.donorId;
  document.getElementById('request-contact').value = currentUserData.phone || '';
  
  const detailsHtml = `
    <h4>${post.title}</h4>
    <p><strong>Description:</strong> ${post.description}</p>
    <p><strong>Quantity:</strong> ${post.quantity}</p>
    <p><strong>Type:</strong> ${post.foodType}</p>
    <p><strong>Donor:</strong> ${post.donorName}</p>
  `;
  document.getElementById('request-food-details').innerHTML = detailsHtml;
  
  document.getElementById('request-modal').classList.remove('hidden');
}

async function handleRequestFood(event) {
  event.preventDefault();
  
  const postId = document.getElementById('request-post-id').value;
  const donorId = document.getElementById('request-donor-id').value;
  const message = document.getElementById('request-message').value;
  const contact = document.getElementById('request-contact').value;
  
  try {
    // Check if already requested
    const existingRequest = await db.collection('requests')
      .where('postId', '==', postId)
      .where('receiverId', '==', currentUser.uid)
      .get();
    
    if (!existingRequest.empty) {
      showToast('You have already requested this food', 'error');
      return;
    }
    
    await db.collection('requests').add({
      postId,
      donorId,
      receiverId: currentUser.uid,
      receiverName: currentUserData.name,
      receiverContact: contact,
      message,
      status: 'pending',
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    
    showToast('Request sent successfully!', 'success');
    closeModal('request-modal');
    document.getElementById('request-form').reset();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

async function loadRequestsForDonor() {
  const container = document.getElementById('requests-list');
  container.innerHTML = '<div class="loading"></div>';
  
  try {
    const snapshot = await db.collection('requests')
      .where('donorId', '==', currentUser.uid)
      .orderBy('createdAt', 'desc')
      .get();
    
    if (snapshot.empty) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">📬</div>
          <h3>No requests yet</h3>
          <p>Requests from receivers will appear here</p>
        </div>
      `;
      return;
    }
    
    container.innerHTML = '';
    
    for (const doc of snapshot.docs) {
      const request = { id: doc.id, ...doc.data() };
      const postDoc = await db.collection('foodPosts').doc(request.postId).get();
      const post = postDoc.data();
      
      container.innerHTML += createRequestCard(request, post, 'donor');
    }
  } catch (error) {
    container.innerHTML = `<p class="text-secondary">Error loading requests</p>`;
    showToast(error.message, 'error');
  }
}

async function loadMyRequests() {
  const container = document.getElementById('my-requests-list');
  container.innerHTML = '<div class="loading"></div>';
  
  try {
    const snapshot = await db.collection('requests')
      .where('receiverId', '==', currentUser.uid)
      .orderBy('createdAt', 'desc')
      .get();
    
    if (snapshot.empty) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">📝</div>
          <h3>No requests yet</h3>
          <p>Browse food and make your first request</p>
          <button class="btn btn--primary" onclick="showPage('browse-food')">Browse Food</button>
        </div>
      `;
      return;
    }
    
    container.innerHTML = '';
    
    for (const doc of snapshot.docs) {
      const request = { id: doc.id, ...doc.data() };
      const postDoc = await db.collection('foodPosts').doc(request.postId).get();
      const post = postDoc.exists ? postDoc.data() : null;
      
      container.innerHTML += createRequestCard(request, post, 'receiver');
    }
  } catch (error) {
    container.innerHTML = `<p class="text-secondary">Error loading requests</p>`;
    showToast(error.message, 'error');
  }
}

function createRequestCard(request, post, userType) {
  if (!post) {
    return `
      <div class="request-card">
        <p class="text-secondary">Food post no longer available</p>
      </div>
    `;
  }
  
  const statusClass = request.status;
  const statusText = request.status.charAt(0).toUpperCase() + request.status.slice(1);
  
  let actions = '';
  if (userType === 'donor' && request.status === 'pending') {
    actions = `
      <div class="request-actions">
        <button class="btn btn--primary btn--sm" onclick="acceptRequest('${request.id}')">
          ✓ Accept
        </button>
        <button class="btn btn--secondary btn--sm" onclick="rejectRequest('${request.id}')">
          ✗ Reject
        </button>
      </div>
    `;
  } else if (userType === 'receiver') {
    if (request.status === 'pending') {
      actions = `
        <div class="request-actions">
          <button class="btn btn--secondary btn--sm" onclick="confirmDelete('${request.id}', 'request')">
            🗑️ Delete Request
          </button>
        </div>
      `;
    } else if (request.status === 'accepted') {
      const mapsLink = `https://www.google.com/maps?q=${post.location.lat},${post.location.lng}`;
      actions = `
        <div class="request-message">
          <strong>✅ Request Accepted!</strong>
          <p><strong>Donor Contact:</strong> ${post.contactPhone}</p>
          <p><strong>Pickup Location:</strong> ${post.location.address || 'See map'}</p>
          <p><strong>Pickup Time:</strong> ${post.pickupTime}</p>
        </div>
        <div class="request-actions">
          <a href="${mapsLink}" target="_blank" class="btn btn--primary btn--sm">
            📍 Open in Maps
          </a>
        </div>
      `;
    }
  }
  
  return `
    <div class="request-card">
      <div class="request-header">
        <div>
          <h3>${post.title}</h3>
          <p class="text-secondary">${userType === 'donor' ? 'From: ' + request.receiverName : 'Donor: ' + post.donorName}</p>
        </div>
        <span class="status-badge ${statusClass}">${statusText}</span>
      </div>
      <div class="request-info">
        <div>📦 ${post.quantity}</div>
        <div>🍽️ ${post.foodType}</div>
        <div>📞 ${request.receiverContact}</div>
        <div>📅 ${new Date(request.createdAt?.toDate()).toLocaleDateString()}</div>
      </div>
      <div class="request-message">
        <strong>Message:</strong>
        <p>${request.message}</p>
      </div>
      ${actions}
    </div>
  `;
}

async function acceptRequest(requestId) {
  try {
    const requestDoc = await db.collection('requests').doc(requestId).get();
    const request = requestDoc.data();
    
    const postDoc = await db.collection('foodPosts').doc(request.postId).get();
    const post = postDoc.data();
    
    // Update request status
    await db.collection('requests').doc(requestId).update({
      status: 'accepted',
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    
    // Create notification
    await db.collection('notifications').add({
      userId: request.receiverId,
      postId: request.postId,
      requestId: requestId,
      message: 'Your food request has been accepted!',
      read: false,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      foodDetails: {
        title: post.title,
        quantity: post.quantity,
        pickupTime: post.pickupTime,
        location: post.location,
        donorContact: post.contactPhone
      }
    });
    
    showToast('Request accepted and notification sent!', 'success');
    loadRequestsForDonor();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

async function rejectRequest(requestId) {
  try {
    await db.collection('requests').doc(requestId).update({
      status: 'rejected',
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    
    showToast('Request rejected', 'success');
    loadRequestsForDonor();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

async function deleteRequest(requestId) {
  try {
    await db.collection('requests').doc(requestId).delete();
    showToast('Request deleted', 'success');
    closeModal('confirm-modal');
    loadMyRequests();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

// Notification Functions
async function loadNotifications() {
  const container = document.getElementById('notifications-list');
  container.innerHTML = '<div class="loading"></div>';
  
  try {
    const snapshot = await db.collection('notifications')
      .where('userId', '==', currentUser.uid)
      .orderBy('createdAt', 'desc')
      .get();
    
    if (snapshot.empty) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">🔔</div>
          <h3>No notifications</h3>
          <p>You'll see notifications here when your requests are accepted</p>
        </div>
      `;
      return;
    }
    
    container.innerHTML = '';
    snapshot.forEach(doc => {
      const notification = { id: doc.id, ...doc.data() };
      container.innerHTML += createNotificationCard(notification);
    });
  } catch (error) {
    container.innerHTML = `<p class="text-secondary">Error loading notifications</p>`;
    showToast(error.message, 'error');
  }
}

function createNotificationCard(notification) {
  const unreadClass = !notification.read ? 'unread' : '';
  const details = notification.foodDetails;
  const mapsLink = `https://www.google.com/maps?q=${details.location.lat},${details.location.lng}`;
  
  return `
    <div class="notification-card ${unreadClass}">
      <div class="notification-header">
        <h4>✅ ${notification.message}</h4>
      </div>
      <div class="notification-details">
        <p><strong>Food:</strong> ${details.title}</p>
        <p><strong>Quantity:</strong> ${details.quantity}</p>
        <p><strong>Pickup Time:</strong> ${details.pickupTime}</p>
        <p><strong>Donor Contact:</strong> ${details.donorContact}</p>
        <p><strong>Location:</strong> ${details.location.address || 'See map'}</p>
      </div>
      <div class="notification-actions">
        <a href="${mapsLink}" target="_blank" class="btn btn--primary btn--sm">
          📍 Open in Maps
        </a>
        ${!notification.read ? `
          <button class="btn btn--secondary btn--sm" onclick="markAsRead('${notification.id}')">
            ✓ Mark as Read
          </button>
        ` : ''}
        <button class="btn btn--secondary btn--sm" onclick="confirmDelete('${notification.id}', 'notification')">
          🗑️ Delete
        </button>
      </div>
    </div>
  `;
}

async function markAsRead(notificationId) {
  try {
    await db.collection('notifications').doc(notificationId).update({
      read: true
    });
    loadNotifications();
    updateNotificationBadge();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

async function deleteNotification(notificationId) {
  try {
    await db.collection('notifications').doc(notificationId).delete();
    showToast('Notification deleted', 'success');
    closeModal('confirm-modal');
    loadNotifications();
    updateNotificationBadge();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

async function updateNotificationBadge() {
  if (currentUserData?.userType !== 'receiver') return;
  
  try {
    const snapshot = await db.collection('notifications')
      .where('userId', '==', currentUser.uid)
      .where('read', '==', false)
      .get();
    
    const badge = document.getElementById('notif-badge');
    if (snapshot.size > 0) {
      badge.textContent = snapshot.size;
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  } catch (error) {
    console.error('Error updating badge:', error);
  }
}

// Stats Functions
async function loadDonorStats() {
  try {
    const postsSnapshot = await db.collection('foodPosts')
      .where('donorId', '==', currentUser.uid)
      .get();
    
    const activeCount = postsSnapshot.docs.filter(doc => 
      doc.data().status === 'active'
    ).length;
    
    const requestsSnapshot = await db.collection('requests')
      .where('donorId', '==', currentUser.uid)
      .where('status', '==', 'pending')
      .get();
    
    document.getElementById('total-posts-stat').textContent = postsSnapshot.size;
    document.getElementById('active-posts-stat').textContent = activeCount;
    document.getElementById('pending-requests-stat').textContent = requestsSnapshot.size;
  } catch (error) {
    console.error('Error loading stats:', error);
  }
}

async function loadReceiverStats() {
  try {
    const requestsSnapshot = await db.collection('requests')
      .where('receiverId', '==', currentUser.uid)
      .get();
    
    const acceptedCount = requestsSnapshot.docs.filter(doc => 
      doc.data().status === 'accepted'
    ).length;
    
    const foodSnapshot = await db.collection('foodPosts')
      .where('status', '==', 'active')
      .get();
    
    document.getElementById('total-requests-stat').textContent = requestsSnapshot.size;
    document.getElementById('accepted-requests-stat').textContent = acceptedCount;
    document.getElementById('nearby-food-stat').textContent = foodSnapshot.size;
  } catch (error) {
    console.error('Error loading stats:', error);
  }
}

// Realtime Listeners
function setupRealtimeListeners() {
  if (currentUserData?.userType === 'receiver') {
    const unsubscribe = db.collection('notifications')
      .where('userId', '==', currentUser.uid)
      .where('read', '==', false)
      .onSnapshot(() => {
        updateNotificationBadge();
      });
    unsubscribeListeners.push(unsubscribe);
  }
}

// Modal Functions
function closeModal(modalId) {
  document.getElementById(modalId).classList.add('hidden');
}

// Toast Notification
function showToast(message, type = 'success') {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className = `toast ${type}`;
  
  setTimeout(() => {
    toast.classList.add('hidden');
  }, 5000);
}

// Chatbot Functions
const chatbotKnowledge = {
  post_food: {
    keywords: ['post', 'donate', 'add', 'create', 'upload', 'share', 'give'],
    response: "To post food as a donor:\n1. Click 'Post Food' from your dashboard\n2. Fill in details (title, description, quantity, expiry date)\n3. Click 'Get My Location' or enter manually\n4. Add contact phone and submit\n5. Your post will appear to receivers nearby!"
  },
  request_food: {
    keywords: ['request', 'get', 'receive', 'need', 'want', 'take'],
    response: "To request food:\n1. Go to 'Browse Food' page\n2. Allow location access to see nearby donations\n3. Browse available food with distances\n4. Click 'Request Food' on desired item\n5. Write a message to the donor and submit\n6. Check 'My Requests' for status updates"
  },
  manage_requests: {
    keywords: ['accept', 'reject', 'approve', 'decline', 'manage', 'respond'],
    response: "To manage requests as a donor:\n1. Go to 'Manage Requests' from dashboard\n2. View all requests for your food posts\n3. Click 'Accept' to approve or 'Reject' to decline\n4. Accepted requests automatically notify the receiver with your contact info and location"
  },
  location_help: {
    keywords: ['location', 'distance', 'where', 'map', 'nearby', 'gps', 'coordinates'],
    response: "Location features:\n- Click 'Get My Location' to use automatic GPS detection\n- Browser will ask for permission - click 'Allow'\n- Or enter your address manually if GPS is unavailable\n- Food posts show distance from your current location\n- Closer donations appear first in the list\n- Map links open in Google Maps for directions"
  },
  edit_instructions: {
    keywords: ['edit', 'change', 'update', 'modify', 'correct'],
    response: "To edit your food post:\n1. Go to 'My Posts' page\n2. Find the post you want to edit\n3. Click the 'Edit' button\n4. Modify any fields (title, description, quantity, etc.)\n5. Click 'Save Changes'\n6. Updates are saved immediately to the database"
  },
  delete_instructions: {
    keywords: ['delete', 'remove', 'cancel', 'discard'],
    response: "To delete items:\n- Food Posts: Go to 'My Posts' → Click 'Delete' → Confirm\n- Requests: Go to 'My Requests' → Click 'Delete' on pending requests\n- All associated data is removed from the system\n- Deleted posts also remove related requests automatically"
  },
  notifications: {
    keywords: ['notification', 'alert', 'message', 'updates', 'bell', 'accepted'],
    response: "About notifications:\n- You receive notifications when your request is accepted\n- Click the bell icon to see all notifications\n- Notifications show donor contact, food details, and pickup location\n- Click 'Open in Maps' to get directions\n- Mark notifications as read to clear the badge\n- Notifications are saved until you delete them"
  },
  authentication: {
    keywords: ['login', 'signup', 'register', 'account', 'password', 'sign in', 'sign up'],
    response: "Account management:\n- Click 'Sign Up' to create a new account\n- Choose 'Donor' if you want to donate food\n- Choose 'Receiver' if you want to receive food\n- Provide name, email, and password\n- Use 'Login' if you already have an account\n- Click 'Profile' to edit your information\n- Use 'Logout' to sign out securely"
  },
  general_help: {
    keywords: ['help', 'how', 'what', 'guide', 'support', 'info'],
    response: "I'm here to help! I can assist with:\n✅ Posting food donations\n✅ Requesting food\n✅ Managing requests\n✅ Location and distance features\n✅ Editing and deleting\n✅ Notifications\n✅ Account issues\n\nWhat would you like to know more about?"
  }
};

function toggleChatbot() {
  const window = document.getElementById('chatbot-window');
  window.classList.toggle('hidden');
}

function handleQuickAction(action) {
  const responses = {
    post_food: chatbotKnowledge.post_food.response,
    request_food: chatbotKnowledge.request_food.response,
    manage_requests: chatbotKnowledge.manage_requests.response,
    activity: "Click on 'My Posts' (for donors) or 'My Requests' (for receivers) to view your activity!"
  };
  
  addBotMessage(responses[action] || chatbotKnowledge.general_help.response);
}

function handleChatInput(event) {
  if (event.key === 'Enter') {
    sendChatMessage();
  }
}

function sendChatMessage() {
  const input = document.getElementById('chatbot-input-field');
  const message = input.value.trim();
  
  if (!message) return;
  
  addUserMessage(message);
  input.value = '';
  
  // Process message
  const response = getChatbotResponse(message);
  setTimeout(() => {
    addBotMessage(response);
  }, 500);
}

function getChatbotResponse(message) {
  const lowerMessage = message.toLowerCase();
  
  // Check each knowledge category
  for (const [key, data] of Object.entries(chatbotKnowledge)) {
    if (data.keywords) {
      for (const keyword of data.keywords) {
        if (lowerMessage.includes(keyword)) {
          return data.response;
        }
      }
    }
  }
  
  // Default response
  return "I can help you with:\n- How to post food\n- How to request food\n- Managing requests\n- Location features\n- Editing/deleting posts\n- Notifications\n- Account help\n\nWhat would you like to know?";
}

function addUserMessage(message) {
  const container = document.getElementById('chatbot-messages');
  const messageDiv = document.createElement('div');
  messageDiv.className = 'user-message';
  messageDiv.innerHTML = `<p>${escapeHtml(message)}</p>`;
  container.appendChild(messageDiv);
  container.scrollTop = container.scrollHeight;
}

function addBotMessage(message) {
  const container = document.getElementById('chatbot-messages');
  const messageDiv = document.createElement('div');
  messageDiv.className = 'bot-message';
  messageDiv.innerHTML = `<p>${escapeHtml(message)}</p>`;
  container.appendChild(messageDiv);
  container.scrollTop = container.scrollHeight;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Initialize
window.addEventListener('load', () => {
  // Try to get location on load
  if ('geolocation' in navigator && currentUser) {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        currentLocation = {
          lat: position.coords.latitude,
          lng: position.coords.longitude
        };
      },
      () => {}
    );
  }
});