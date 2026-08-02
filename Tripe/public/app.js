// ============================================
// PART 1: LOGIN / REGISTER PAGE
// ============================================
(function() {
  var tabLogin = document.getElementById('tabLogin');
  var tabRegister = document.getElementById('tabRegister');
  var loginForm = document.getElementById('loginForm');
  var registerForm = document.getElementById('registerForm');
  var msgBox = document.getElementById('msgBox');
  if (!tabLogin) return;

  function showMsg(text, type) {
    msgBox.textContent = text;
    msgBox.className = 'form-msg show ' + type;
  }

  function clearMsg() {
    msgBox.className = 'form-msg';
  }

  tabLogin.addEventListener('click', function() {
    tabLogin.classList.add('active');
    tabRegister.classList.remove('active');
    loginForm.style.display = 'block';
    registerForm.style.display = 'none';
    clearMsg();
  });

  tabRegister.addEventListener('click', function() {
    tabRegister.classList.add('active');
    tabLogin.classList.remove('active');
    registerForm.style.display = 'block';
    loginForm.style.display = 'none';
    clearMsg();
  });

  loginForm.addEventListener('submit', async function(e) {
    e.preventDefault();
    clearMsg();
    var email = document.getElementById('loginEmail').value.trim();
    var password = document.getElementById('loginPassword').value;
    try {
      var res = await fetch('http://localhost:8080/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email, password: password })
      });
      var data = await res.json();
      if (res.ok && data.ok) {
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        window.location.href = 'dashboard.html';
      } else {
        showMsg(data.error || 'Could not log in.', 'err');
      }
    } catch (err) {
      showMsg('Could not reach the server. Make sure the server is running on port 8080', 'err');
    }
  });

  registerForm.addEventListener('submit', async function(e) {
    e.preventDefault();
    clearMsg();
    var name = document.getElementById('regName').value.trim();
    var email = document.getElementById('regEmail').value.trim();
    var password = document.getElementById('regPassword').value;
    try {
      var res = await fetch('http://localhost:8080/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name, email: email, password: password })
      });
      var data = await res.json();
      if (res.ok && data.ok) {
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        window.location.href = 'dashboard.html';
      } else {
        showMsg(data.error || 'Could not create account.', 'err');
      }
    } catch (err) {
      showMsg('Could not reach the server. Make sure the server is running on port 8080', 'err');
    }
  });
})();

// ============================================
// PART 2: DASHBOARD PAGE - Core Functions
// ============================================

function getAuthHeader() {
  var token = localStorage.getItem('token');
  return {
    'Authorization': 'Bearer ' + token,
    'Content-Type': 'application/json'
  };
}

function getApiBase() {
  return 'http://localhost:8080';
}

function showToast(message, type) {
  type = type || 'success';
  var toast = document.createElement('div');
  toast.className = 'toast toast-' + type;
  toast.textContent = message;
  toast.style.cssText = 'position: fixed; bottom: 20px; right: 20px; padding: 12px 24px; background: ' + (type === 'error' ? '#C1443C' : '#1D6F64') + '; color: white; border-radius: 6px; font-family: var(--body); z-index: 1000; box-shadow: 0 4px 12px rgba(0,0,0,0.2); animation: slideIn 0.3s ease;';
  document.body.appendChild(toast);
  setTimeout(function() {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.3s';
    setTimeout(function() { toast.remove(); }, 300);
  }, 3000);
}

async function loadDashboard() {
  var content = document.getElementById('dashContent');
  if (!content) return;

  try {
    var res = await fetch(getApiBase() + '/api/account', {
      headers: getAuthHeader()
    });
    if (res.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = 'login.html';
      return;
    }
    var data = await res.json();

    document.getElementById('userName').textContent = 'Hi, ' + data.name;
    document.getElementById('userEmail').textContent = data.email;

    var tpl = document.getElementById('tpl-body').content.cloneNode(true);
    content.innerHTML = '';
    content.appendChild(tpl);

    renderFlights(data.flights);
    renderBookings(data.bookings);
    renderReceipts(data.receipts);

    setupFlightSearch();
    setupFlightTracking();
    setupCityAutocomplete('searchCity', 'roomCitySuggestions');
    setupRoomSearch();
    setupBookingManagement();

    var searchCity = document.getElementById('searchCity');
    if (searchCity && !searchCity.value.trim()) {
      searchCity.value = 'Pune';
    }
    if (typeof searchRooms === 'function') {
      searchRooms();
    }

  } catch (err) {
    content.innerHTML = '<div class="empty-state">Could not reach the server. Make sure the server is running on port 8080.</div>';
  }

  document.getElementById('logoutBtn')?.addEventListener('click', async function() {
    await fetch(getApiBase() + '/api/logout', { method: 'POST' });
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = 'login.html';
  });
}

// ============================================
// PART 3: DASHBOARD - Render Functions
// ============================================

function renderFlights(flights) {
  var countEl = document.getElementById('flightsCount');
  var el = document.getElementById('flightsList');

  if (countEl) countEl.textContent = flights.length + ' tracked';
  if (!el) return;

  if (flights.length === 0) {
    el.innerHTML = '<div class="empty-state">No flights booked yet. Search and book one below!</div>';
    return;
  }

  el.innerHTML = flights.map(function(f, index) {
    return '<div class="flight-item" id="flight-' + index + '">' +
      '<div><div style="font-weight:700;">' + f.no + ' · ' + f.route + '</div>' +
      '<div class="item-meta">Gate ' + f.gate + ' · ' + f.date + '</div></div>' +
      '<div><span class="status ' + f.status + '">' + f.eta + '</span></div>' +
      '<div><div class="item-meta">' + (f.seat || '') + '</div>' +
      '<button class="btn btn-danger btn-small cancel-flight-btn" data-flightno="' + f.no + '" style="margin-top:4px;font-size:10px;padding:4px 8px;">Cancel Ticket</button></div>' +
      '</div>';
  }).join('');

  document.querySelectorAll('.cancel-flight-btn').forEach(function(btn) {
    btn.addEventListener('click', cancelFlight);
  });
}

function renderBookings(bookings) {
  var countEl = document.getElementById('bookingsCount');
  var el = document.getElementById('bookingsList');

  if (countEl) countEl.textContent = bookings.length + ' booking(s)';
  if (!el) return;

  if (bookings.length === 0) {
    el.innerHTML = '<div class="empty-state">No hotel bookings yet.</div>';
    return;
  }

  el.innerHTML = bookings.map(function(b, index) {
    return '<div class="booking-item" id="booking-' + index + '">' +
      '<div><div style="font-weight:700;">' + b.hotel + '</div>' +
      '<div class="item-meta">' + b.checkin + ' → ' + b.checkout + ' · ' + b.id + '</div></div>' +
      '<div><span class="status ' + b.status + '">' + b.status + '</span></div>' +
      '<div><div class="item-amount">₹' + Number(b.amount).toLocaleString('en-IN') + '</div>' +
      '<button class="btn btn-danger btn-small cancel-booking-btn" data-bookingid="' + b.id + '" style="margin-top:4px;font-size:10px;padding:4px 8px;">Cancel</button></div>' +
      '</div>';
  }).join('');

  document.querySelectorAll('.cancel-booking-btn').forEach(function(btn) {
    btn.addEventListener('click', cancelBooking);
  });
}

function renderReceipts(receipts) {
  var countEl = document.getElementById('receiptsCount');
  var el = document.getElementById('receiptsList');

  if (countEl) countEl.textContent = receipts.length + ' receipt(s)';
  if (!el) return;

  if (receipts.length === 0) {
    el.innerHTML = '<div class="empty-state">No payment receipts yet.</div>';
    return;
  }

  el.innerHTML = receipts.map(function(r) {
    return '<div class="receipt-item">' +
      '<div><div style="font-weight:700;">' + r.item + '</div>' +
      '<div class="item-meta">' + r.id + ' · ' + r.date + ' · ' + r.method + '</div></div>' +
      '<div class="item-amount">₹' + Number(r.amount).toLocaleString('en-IN') + '</div>' +
      '<div class="item-meta">' + (r.method === 'Refund' ? 'REFUNDED' : 'PAID') + '</div>' +
      '</div>';
  }).join('');
}

// ============================================
// PART 4: DASHBOARD - Flight Search & Booking (NEW)
// ============================================

function setupFlightSearch() {
  var searchBtn = document.getElementById('searchFlightsBtn');
  if (!searchBtn) return;

  searchBtn.addEventListener('click', searchFlights);

  document.querySelectorAll('#searchSource, #searchDestination, #searchDate, #searchPassengers').forEach(function(input) {
    input.addEventListener('keypress', function(e) {
      if (e.key === 'Enter') {
        searchFlights();
      }
    });
  });

  setupCityAutocomplete('searchSource', 'sourceSuggestions');
  setupCityAutocomplete('searchDestination', 'destSuggestions');
}

var cityList = [
  'Mumbai', 'Delhi', 'Bangalore', 'Chennai', 'Kolkata', 'Hyderabad', 'Pune',
  'Goa', 'Ahmedabad', 'Jaipur', 'Lucknow', 'Kochi', 'Chandigarh', 'Bhopal',
  'Indore', 'Nagpur', 'Patna', 'Guwahati', 'Amritsar', 'Srinagar', 'Udaipur',
  'Varanasi', 'Surat', 'Ranchi', 'Bhubaneswar', 'Dubai', 'Singapore',
  'Bangkok', 'London', 'New York'
];

function setupCityAutocomplete(inputId, listId) {
  var input = document.getElementById(inputId);
  var list = document.getElementById(listId);
  if (!input || !list) return;

  input.addEventListener('input', function() {
    var val = input.value.trim().toLowerCase();
    if (!val) {
      list.classList.remove('show');
      list.innerHTML = '';
      return;
    }
    var matches = cityList.filter(function(c) {
      return c.toLowerCase().indexOf(val) === 0;
    });
    if (matches.length === 0) {
      list.classList.remove('show');
      list.innerHTML = '';
      return;
    }
    list.innerHTML = matches.map(function(c) {
      return '<div class="autocomplete-item">' + c + '</div>';
    }).join('');
    list.classList.add('show');
  });

  list.addEventListener('mousedown', function(e) {
    var item = e.target.closest('.autocomplete-item');
    if (!item) return;
    input.value = item.textContent;
    list.classList.remove('show');
    list.innerHTML = '';
  });

  input.addEventListener('blur', function() {
    setTimeout(function() { list.classList.remove('show'); }, 150);
  });

  input.addEventListener('focus', function() {
    if (input.value.trim()) input.dispatchEvent(new Event('input'));
  });
}

async function searchFlights() {
  var source = document.getElementById('searchSource').value.trim();
  var destination = document.getElementById('searchDestination').value.trim();
  var date = document.getElementById('searchDate').value;
  var passengers = document.getElementById('searchPassengers').value || 1;
  var resultsContainer = document.getElementById('flightResults');

  if (!source || !destination) {
    showToast('Please enter source and destination', 'error');
    return;
  }

  resultsContainer.innerHTML = '<div class="loading-state">Searching flights...</div>';

  try {
    var res = await fetch(getApiBase() + '/api/flights/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        source: source, 
        destination: destination, 
        date: date,
        passengers: passengers 
      })
    });

    var data = await res.json();
    resultsContainer.innerHTML = '';

    if (data.flights.length === 0) {
      resultsContainer.innerHTML = '<div class="empty-state">No flights found for this route. Try different dates or destinations.</div>';
      return;
    }

    // Show results count
    var countDiv = document.createElement('div');
    countDiv.style.cssText = 'font-family: var(--mono); font-size: 13px; color: var(--slate); margin-bottom: 12px;';
    countDiv.textContent = data.flights.length + ' flights found';
    resultsContainer.appendChild(countDiv);

    data.flights.forEach(function(flight) {
      var div = document.createElement('div');
      div.className = 'flight-result-item';
      div.innerHTML = 
        '<div>' +
          '<div style="font-weight:700;font-size:16px;">' + flight.no + '</div>' +
          '<div class="item-meta">' + flight.route + ' · ' + flight.date + '</div>' +
          '<div class="item-meta">Gate ' + flight.gate + ' · ' + flight.seats + ' seats available</div>' +
          '<div class="item-meta">Status: <span class="status ' + flight.status + '">' + flight.eta + '</span></div>' +
        '</div>' +
        '<div style="text-align:right;">' +
          '<div class="price">₹' + flight.price.toLocaleString('en-IN') + '</div>' +
          '<div class="item-meta">per person</div>' +
        '</div>' +
        '<div>' +
          '<button class="btn btn-primary book-btn" data-flightid="' + flight.id + '" data-price="' + flight.price + '" data-no="' + flight.no + '" data-route="' + flight.route + '" data-date="' + flight.date + '" data-gate="' + flight.gate + '">Book Now</button>' +
        '</div>';
      resultsContainer.appendChild(div);
    });

    document.querySelectorAll('.book-btn').forEach(function(btn) {
      btn.addEventListener('click', bookFlight);
    });

  } catch (err) {
    resultsContainer.innerHTML = '<div class="empty-state">Error searching flights. Please try again.</div>';
  }
}

function bookFlight(e) {
  var btn = e.target;
  var token = localStorage.getItem('token');

  if (!token) {
    showToast('Please log in first', 'error');
    window.location.href = 'login.html';
    return;
  }

  var passengers = parseInt(document.getElementById('searchPassengers').value) || 1;
  if (passengers < 1 || passengers > 6) passengers = 1;

  var flight = {
    id: btn.dataset.flightid,
    price: parseFloat(btn.dataset.price),
    no: btn.dataset.no,
    route: btn.dataset.route,
    date: btn.dataset.date,
    gate: btn.dataset.gate,
    passengers: passengers
  };

  openSeatModal(flight);
}

// ============================================
// PART 4b: DASHBOARD - Seat Picker Modal (flight booking)
// ============================================

var pendingFlightBooking = null;
var modalSelectedSeat = null;
var modalTakenSeats = new Set();

function openSeatModal(flight) {
  pendingFlightBooking = flight;
  modalSelectedSeat = null;

  var infoEl = document.getElementById('seatModalFlightInfo');
  if (infoEl) {
    infoEl.innerHTML = '<div style="font-weight:700;font-size:16px;">' + flight.no + ' · ' + flight.route + '</div>' +
      '<div class="item-meta">' + flight.date + ' · Gate ' + flight.gate + ' · ₹' + flight.price.toLocaleString('en-IN') + ' per seat · ' + flight.passengers + ' passenger(s)</div>';
  }

  buildModalSeatGrid(flight.no);

  var selEl = document.getElementById('modalSelectedSeat');
  var typeEl = document.getElementById('modalSeatType');
  if (selEl) selEl.textContent = 'None';
  if (typeEl) typeEl.textContent = 'Click a seat to select';

  document.getElementById('seatModal')?.classList.add('show');
}

function closeSeatModal() {
  document.getElementById('seatModal')?.classList.remove('show');
  pendingFlightBooking = null;
  modalSelectedSeat = null;
}

function buildModalSeatGrid(flightNo) {
  var grid = document.getElementById('seatGridModal');
  if (!grid) return;

  // Deterministic-looking "taken" seats based on the flight number, so results
  // stay consistent if the same flight is opened again in this session.
  var seed = 0;
  for (var i = 0; i < flightNo.length; i++) seed += flightNo.charCodeAt(i) * (i + 1);

  var allIds = [];
  [1, 2].forEach(function(r) { ['A', 'B', 'C', 'D', 'E', 'F'].forEach(function(c) { allIds.push('P' + r + c); }); });
  for (var r = 1; r <= 6; r++) { ['A', 'B', 'C', 'D', 'E', 'F'].forEach(function(c) { allIds.push('E' + r + c); }); }

  modalTakenSeats = new Set();
  var tCount = 3 + (seed % 6);
  for (var k = 0; k < tCount; k++) {
    modalTakenSeats.add(allIds[(seed * 7 + k * 13) % allIds.length]);
  }

  grid.innerHTML = '<div class="cabin-label">Premium</div><div class="seatgrid" id="modalPremiumRows"></div>' +
    '<div class="cabin-label">Economy</div><div class="seatgrid" id="modalEconomyRows"></div>';

  fillModalSeatRows('modalPremiumRows', 2, 'P', true);
  fillModalSeatRows('modalEconomyRows', 6, 'E', false);
}

function fillModalSeatRows(containerId, rows, prefix, premium) {
  var grid = document.getElementById(containerId);
  if (!grid) return;

  var html = '';
  for (var r = 1; r <= rows; r++) {
    ['A', 'B', 'C', 'gap', 'D', 'E', 'F'].forEach(function(col) {
      if (col === 'gap') {
        html += '<div class="seat aisle-gap"></div>';
        return;
      }
      var id = prefix + r + col;
      var taken = modalTakenSeats.has(id);
      html += '<button type="button" class="seat' + (premium ? ' premium' : '') + (taken ? ' taken' : '') +
        '" data-id="' + id + '" data-premium="' + premium + '"' + (taken ? ' disabled' : '') + '>' + id + '</button>';
    });
  }
  grid.innerHTML = html;
}

function setupSeatModal() {
  var modal = document.getElementById('seatModal');
  if (!modal) return;

  modal.addEventListener('click', function(e) {
    var seat = e.target.closest('.seat');
    if (!seat || seat.classList.contains('taken') || seat.classList.contains('aisle-gap')) return;

    modal.querySelectorAll('.seat.selected').forEach(function(s) { s.classList.remove('selected'); });
    seat.classList.add('selected');
    modalSelectedSeat = { id: seat.dataset.id, premium: seat.dataset.premium === 'true' };

    document.getElementById('modalSelectedSeat').textContent = modalSelectedSeat.id;
    document.getElementById('modalSeatType').textContent = modalSelectedSeat.premium ? 'Premium (+₹850)' : 'Standard — included in fare';
  });

  document.getElementById('modalCancelBtn')?.addEventListener('click', closeSeatModal);
  document.getElementById('modalConfirmBtn')?.addEventListener('click', confirmFlightBooking);
}

async function confirmFlightBooking() {
  if (!pendingFlightBooking) return;
  if (!modalSelectedSeat) {
    showToast('Please select a seat first', 'error');
    return;
  }

  var token = localStorage.getItem('token');
  if (!token) {
    showToast('Please log in first', 'error');
    window.location.href = 'login.html';
    return;
  }

  var flight = pendingFlightBooking;
  var seatSurcharge = modalSelectedSeat.premium ? 850 : 0;
  var totalAmount = (flight.price * flight.passengers) + seatSurcharge;
  var btn = document.getElementById('modalConfirmBtn');
  var original = btn.textContent;

  try {
    btn.textContent = 'Booking...';
    btn.disabled = true;

    var res = await fetch(getApiBase() + '/api/flights/book', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + token
      },
      body: JSON.stringify({
        flightId: flight.id,
        flightNo: flight.no,
        route: flight.route,
        date: flight.date,
        gate: flight.gate,
        seatPreference: modalSelectedSeat.id,
        passengers: flight.passengers,
        totalAmount: totalAmount
      })
    });

    var data = await res.json();

    if (res.ok && data.ok) {
      showToast('✅ Seat ' + modalSelectedSeat.id + ' booked! Total: ₹' + totalAmount.toLocaleString('en-IN'));
      closeSeatModal();
      loadDashboard();
    } else {
      showToast(data.error || 'Booking failed', 'error');
    }
  } catch (err) {
    showToast('Error booking flight', 'error');
  } finally {
    btn.textContent = original;
    btn.disabled = false;
  }
}

// ============================================
// PART 4c: DASHBOARD - Track Any Flight
// ============================================

function setupFlightTracking() {
  var btn = document.getElementById('searchStatusBtn');
  if (!btn) return;

  btn.addEventListener('click', trackFlight);
  document.getElementById('flightStatusInput')?.addEventListener('keypress', function(e) {
    if (e.key === 'Enter') trackFlight();
  });
}

async function trackFlight() {
  var input = document.getElementById('flightStatusInput');
  var flightNo = input.value.trim();
  var resultsContainer = document.getElementById('flightStatusResults');

  if (!flightNo) {
    showToast('Enter a flight number to track', 'error');
    return;
  }

  resultsContainer.innerHTML = '<div class="loading-state">Checking live status...</div>';

  try {
    var res = await fetch(getApiBase() + '/api/flights/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ flightNo: flightNo })
    });

    if (!res.ok) {
      resultsContainer.innerHTML = '<div class="empty-state">Server responded with an error (' + res.status +
        '). If you just updated Server.java, stop the server, run <code>javac -encoding UTF-8 -d out Server.java</code> again, then restart it.</div>';
      return;
    }

    var data = await res.json();

    if (!res.ok || !data.ok) {
      resultsContainer.innerHTML = '<div class="empty-state">' + (data.error || 'Could not find that flight.') + '</div>';
      return;
    }

    var f = data.flight;
    resultsContainer.innerHTML = '<div class="track-result">' +
      '<div><div style="font-weight:700;font-size:16px;">' + f.no + ' · ' + f.route + '</div>' +
      '<div class="item-meta">Gate ' + f.gate + ' · ' + f.date + '</div>' +
      (f.reason ? '<div class="item-meta" style="margin-top:4px;color:var(--coral);">' + f.reason + '</div>' : '') +
      '</div>' +
      '<div><span class="status ' + f.status + '">' + f.eta + '</span></div>' +
      '<div><button class="btn btn-outline btn-small track-add-btn" data-no="' + f.no + '" data-route="' + f.route +
      '" data-status="' + f.status + '" data-eta="' + f.eta + '" data-gate="' + f.gate + '" data-date="' + f.date +
      '">+ Track this flight</button></div>' +
      '</div>';

    document.querySelector('.track-add-btn')?.addEventListener('click', addTrackedFlight);

  } catch (err) {
    resultsContainer.innerHTML = '<div class="empty-state">Could not reach the server at localhost:8080. Make sure Server.java is compiled and running.<br><span style="font-size:11px;">(' + err.message + ')</span></div>';
  }
}

async function addTrackedFlight(e) {
  var btn = e.target;
  var token = localStorage.getItem('token');
  if (!token) {
    showToast('Please log in first', 'error');
    window.location.href = 'login.html';
    return;
  }

  try {
    btn.textContent = 'Adding...';
    btn.disabled = true;

    var res = await fetch(getApiBase() + '/api/flights/track/add', {
      method: 'POST',
      headers: getAuthHeader(),
      body: JSON.stringify({
        no: btn.dataset.no,
        route: btn.dataset.route,
        status: btn.dataset.status,
        eta: btn.dataset.eta,
        gate: btn.dataset.gate,
        date: btn.dataset.date
      })
    });
    var data = await res.json();

    if (res.ok && data.ok) {
      showToast('✈️ ' + (data.message || 'Now tracking this flight.'));
      btn.textContent = '✓ Tracking';
      loadDashboard();
    } else {
      showToast(data.error || 'Could not track flight', 'error');
      btn.textContent = '+ Track this flight';
      btn.disabled = false;
    }
  } catch (err) {
    showToast('Error adding tracked flight', 'error');
    btn.textContent = '+ Track this flight';
    btn.disabled = false;
  }
}

// ============================================
// PART 4d: DASHBOARD - Hotel Room Search & Booking
// ============================================

var pendingRoomBooking = null;

var roomSearchTimer = null;
var fallbackRooms = [
  { hotel: 'JW Marriott', city: 'Pune', roomType: 'Club Room', desc: 'City-view room with club lounge access', image: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?w=400&h=280&fit=crop&crop=center', price: 7800 },
  { hotel: 'Hyatt Regency', city: 'Pune', roomType: 'Premium Room', desc: 'Modern room with spacious workspace', image: 'https://images.unsplash.com/photo-1512917760584-0f36d78e8b17?w=400&h=280&fit=crop&crop=center', price: 8400 },
  { hotel: 'The Corinthians Resort', city: 'Pune', roomType: 'Luxury Suite', desc: 'Suite with balcony and garden views', image: 'https://images.unsplash.com/photo-1512917622954-1d4bb1d9fdc0?w=400&h=280&fit=crop&crop=center', price: 11500 }
];

function renderRoomCards(resultsContainer, rooms, notice) {
  resultsContainer.innerHTML = '';
  if (notice) {
    var note = document.createElement('div');
    note.className = 'empty-state';
    note.textContent = notice;
    resultsContainer.appendChild(note);
  }
  rooms.forEach(function(r) {
    var div = document.createElement('div');
    div.className = 'card roomcard';
    div.innerHTML =
      '<div class="thumb"><img src="' + r.image + '" alt="' + r.roomType + '" loading="lazy"></div>' +
      '<div class="body">' +
      '<h5>' + r.hotel + '</h5>' +
      '<p style="font-size:13px;color:var(--slate);margin-top:4px;">' + r.roomType + ' · ' + r.desc + '</p>' +
      '<div class="price">₹' + Number(r.price).toLocaleString('en-IN') + ' / night</div>' +
      '<button class="btn btn-primary book-room-btn" style="width:100%;" data-hotel="' + r.hotel + '" data-roomtype="' + r.roomType + '" data-price="' + r.price + '" data-image="' + r.image + '">Book this room</button>' +
      '</div>';
    resultsContainer.appendChild(div);
  });
  document.querySelectorAll('.book-room-btn').forEach(function(btn) {
    btn.addEventListener('click', openRoomModal);
  });
}

function setupRoomSearch() {
  var btn = document.getElementById('searchRoomsBtn');
  var searchCity = document.getElementById('searchCity');
  if (!btn || !searchCity) return;

  btn.addEventListener('click', searchRooms);
  searchCity.addEventListener('input', function() {
    if (roomSearchTimer) clearTimeout(roomSearchTimer);
    roomSearchTimer = setTimeout(function() {
      if (searchCity.value.trim().length >= 2) {
        searchRooms();
      }
    }, 300);
  });
  searchCity.addEventListener('keydown', function(e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      searchRooms();
    }
  });
}

async function searchRooms() {
  var city = document.getElementById('searchCity').value.trim();
  var checkin = document.getElementById('searchCheckin').value;
  var checkout = document.getElementById('searchCheckout').value;
  var resultsContainer = document.getElementById('roomResults');

  if (!city) {
    showToast('Please type a city name to search rooms', 'error');
    return;
  }

  resultsContainer.innerHTML = '<div class="loading-state">Searching rooms...</div>';

  try {
    var res = await fetch(getApiBase() + '/api/rooms/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ city: city, checkin: checkin, checkout: checkout })
    });

    if (!res.ok) {
      resultsContainer.innerHTML = '<div class="empty-state">Server responded with an error (' + res.status +
        '). If you just updated Server.java, stop the server, run <code>javac -encoding UTF-8 -d out Server.java</code> again, then restart it.</div>';
      return;
    }

    var data = await res.json();
    resultsContainer.innerHTML = '';

    if (!data.rooms || data.rooms.length === 0) {
      renderRoomCards(resultsContainer, fallbackRooms);
      return;
    }

    renderRoomCards(resultsContainer, data.rooms);

  } catch (err) {
    resultsContainer.innerHTML = '<div class="empty-state">Could not reach the server at localhost:8080. Make sure Server.java is compiled and running.<br><span style="font-size:11px;">(' + err.message + ')</span></div>';
  }
}

function computeNights(checkin, checkout) {
  if (!checkin || !checkout) return 1;
  var d1 = new Date(checkin), d2 = new Date(checkout);
  var diff = Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
  return diff > 0 ? diff : 1;
}

function openRoomModal(e) {
  var btn = e.target;
  var checkin = document.getElementById('searchCheckin').value || today_();
  var checkout = document.getElementById('searchCheckout').value || today_();
  var nights = computeNights(checkin, checkout);
  var price = parseFloat(btn.dataset.price);

  pendingRoomBooking = {
    hotel: btn.dataset.hotel,
    roomType: btn.dataset.roomtype,
    price: price,
    nights: nights,
    checkin: checkin,
    checkout: checkout,
    image: btn.dataset.image
  };

  var total = price * nights;
  var infoEl = document.getElementById('roomModalInfo');
  if (infoEl) {
    infoEl.innerHTML =
      '<img class="room-modal-thumb" src="' + pendingRoomBooking.image + '" alt="">' +
      '<div style="font-weight:700;font-size:17px;">' + pendingRoomBooking.hotel + '</div>' +
      '<div class="item-meta" style="margin:6px 0;">' + pendingRoomBooking.roomType + ' · ' + nights + ' night(s)</div>' +
      '<div class="item-meta">' + pendingRoomBooking.checkin + ' → ' + pendingRoomBooking.checkout + '</div>' +
      '<div style="font-family:var(--mono);font-weight:700;font-size:20px;margin-top:10px;">₹' + total.toLocaleString('en-IN') + ' total</div>';
  }

  document.getElementById('roomModal')?.classList.add('show');
}

function today_() {
  return new Date().toISOString().slice(0, 10);
}

function closeRoomModal() {
  document.getElementById('roomModal')?.classList.remove('show');
  pendingRoomBooking = null;
}

function setupRoomModal() {
  var modal = document.getElementById('roomModal');
  if (!modal) return;
  document.getElementById('roomModalCancelBtn')?.addEventListener('click', closeRoomModal);
  document.getElementById('roomModalConfirmBtn')?.addEventListener('click', confirmRoomBooking);
}

async function confirmRoomBooking() {
  if (!pendingRoomBooking) return;

  var token = localStorage.getItem('token');
  if (!token) {
    showToast('Please log in first', 'error');
    window.location.href = 'login.html';
    return;
  }

  var total = pendingRoomBooking.price * pendingRoomBooking.nights;
  var btn = document.getElementById('roomModalConfirmBtn');
  var original = btn.textContent;

  try {
    btn.textContent = 'Booking...';
    btn.disabled = true;

    var res = await fetch(getApiBase() + '/api/rooms/book', {
      method: 'POST',
      headers: getAuthHeader(),
      body: JSON.stringify({
        hotel: pendingRoomBooking.hotel,
        roomType: pendingRoomBooking.roomType,
        checkin: pendingRoomBooking.checkin,
        checkout: pendingRoomBooking.checkout,
        amount: total
      })
    });
    var data = await res.json();

    if (res.ok && data.ok) {
      showToast('🏨 Room booked successfully! Total: ₹' + total.toLocaleString('en-IN'));
      closeRoomModal();
      loadDashboard();
    } else {
      showToast(data.error || 'Booking failed', 'error');
    }
  } catch (err) {
    showToast('Error booking room', 'error');
  } finally {
    btn.textContent = original;
    btn.disabled = false;
  }
}

// ============================================
// PART 5: DASHBOARD - Booking Management
// ============================================

function setupBookingManagement() {
  // View booking details
  document.querySelectorAll('.view-booking-btn').forEach(function(btn) {
    btn.addEventListener('click', viewBookingDetails);
  });
}

function viewBookingDetails(e) {
  var bookingId = e.target.dataset.bookingid;
  showToast('Booking ID: ' + bookingId + ' - Details sent to your email', 'success');
}

// ============================================
// PART 6: DASHBOARD - Cancel Functions
// ============================================

async function cancelFlight(e) {
  var flightNo = e.target.dataset.flightno;
  if (!confirm('Cancel ticket for ' + flightNo + '? This action cannot be undone.')) return;

  try {
    var res = await fetch(getApiBase() + '/api/flights/cancel', {
      method: 'POST',
      headers: getAuthHeader(),
      body: JSON.stringify({ flightNo: flightNo })
    });

    var data = await res.json();
    if (res.ok) {
      showToast('✈️ Flight ticket cancelled successfully. Refund will be processed.');
      loadDashboard();
    } else {
      showToast(data.error || 'Failed to cancel ticket', 'error');
    }
  } catch (err) {
    showToast('Error cancelling ticket', 'error');
  }
}

async function cancelBooking(e) {
  var bookingId = e.target.dataset.bookingid;
  if (!confirm('Cancel hotel booking ' + bookingId + '? This action cannot be undone.')) return;

  try {
    var res = await fetch(getApiBase() + '/api/bookings/cancel', {
      method: 'POST',
      headers: getAuthHeader(),
      body: JSON.stringify({ bookingId: bookingId })
    });

    var data = await res.json();
    if (res.ok) {
      showToast('🏨 Hotel booking cancelled successfully');
      loadDashboard();
    } else {
      showToast(data.error || 'Failed to cancel booking', 'error');
    }
  } catch (err) {
    showToast('Error cancelling booking', 'error');
  }
}

// ============================================
// PART 7: LANDING PAGE - Flight Board
// ============================================

var flights = [
  { no: "FB 204", route: "DEL → BOM", status: "ontime", eta: "On time", gate: "B12", reason: null },
  { no: "FB 517", route: "BLR → GOI", status: "delayed", eta: "Delayed 55m", gate: "C04", reason: "Air traffic congestion at Goa ATC. Revised departure 6:40 PM, new arrival 8:05 PM." },
  { no: "FB 831", route: "BOM → DXB", status: "boarding", eta: "Boarding", gate: "A22", reason: null },
  { no: "FB 118", route: "HYD → DEL", status: "delayed", eta: "Delayed 20m", gate: "D09", reason: "Late arrival of inbound aircraft. Revised departure 4:15 PM." }
];

function renderBoard() {
  var body = document.getElementById('boardBody');
  if (!body) return;

  body.innerHTML = flights.map(function(f, i) {
    return '<div class="board-row">' +
      '<div class="flight-no">' + f.no + '</div>' +
      '<div class="route">' + f.route + '</div>' +
      '<div><span class="status ' + f.status + '">' + f.eta + '</span></div>' +
      '<div class="eta">Gate ' + f.gate + '</div>' +
      '<div>' + (f.reason ? '<button class="reason-toggle" data-i="' + i + '">why?</button>' : '<span class="track-btn">TRACKING</span>') + '</div>' +
      '</div>' +
      '<div class="reason-row" id="reason-' + i + '">' + (f.reason || '') + '</div>';
  }).join('');

  body.querySelectorAll('.reason-toggle').forEach(function(btn) {
    btn.addEventListener('click', function() {
      document.getElementById('reason-' + btn.dataset.i).classList.toggle('show');
    });
  });
}

function startBoardUpdates() {
  setInterval(function() {
    var f = flights[Math.floor(Math.random() * flights.length)];
    if (f.status === 'delayed') {
      var m = parseInt(f.eta.match(/\d+/)?.[0] || 0);
      if (m > 5) {
        f.eta = 'Delayed ' + (m - 5) + 'm';
        renderBoard();
      }
    }
  }, 6000);
}

// ============================================
// PART 8: LANDING PAGE - Pricing Chart
// ============================================

var priceHistory = [6200, 6100, 6300, 6450, 6400, 6600, 6550, 6700, 6800, 6750, 6900, 7000, 6950, 7100, 7050, 7150, 7200, 7100, 7250, 7300, 7280, 7350, 7400, 7380, 7420, 7500, 7480, 7550, 7600, 7240];

function drawChart() {
  var svg = document.getElementById('priceChart');
  if (!svg) return;

  var w = 560, h = 150, pad = 10;
  var max = Math.max.apply(null, priceHistory);
  var min = Math.min.apply(null, priceHistory);
  var pts = priceHistory.map(function(p, i) {
    var x = pad + (i / (priceHistory.length - 1)) * (w - 2 * pad);
    var y = h - pad - ((p - min) / (max - min)) * (h - 2 * pad);
    return x.toFixed(1) + ',' + y.toFixed(1);
  });
  var path = 'M' + pts.join(' L');
  var areaPath = path + ' L' + (w - pad) + ',' + (h - pad) + ' L' + pad + ',' + (h - pad) + ' Z';
  var lastPt = pts[pts.length - 1].split(',');
  svg.innerHTML = '<defs><linearGradient id="fillGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1D6F64" stop-opacity="0.22"/><stop offset="100%" stop-color="#1D6F64" stop-opacity="0"/></linearGradient></defs><path d="' + areaPath + '" fill="url(#fillGrad)"/><path d="' + path + '" fill="none" stroke="#1D6F64" stroke-width="2.5"/><circle cx="' + lastPt[0] + '" cy="' + lastPt[1] + '" r="4.5" fill="#E8A33D"/>';
}

function setupPriceFreeze() {
  var freezeBtn = document.getElementById('freezeBtn');
  if (!freezeBtn) return;

  var frozen = false;
  freezeBtn.addEventListener('click', function() {
    frozen = !frozen;
    this.textContent = frozen ? 'Price frozen for 48h ✓' : 'Freeze this price';
    this.classList.toggle('btn-frozen', frozen);
  });
}

// ============================================
// PART 9: LANDING PAGE - Seat Selection
// ============================================

var takenSeats = new Set(['P1B', 'P2A', 'E3C', 'E5D', 'E6A', 'E7F']);
var selectedSeat = null;

function buildSeats(containerId, rows, prefix, premium) {
  var grid = document.getElementById(containerId);
  if (!grid) return;

  var html = '';
  for (var r = 1; r <= rows; r++) {
    ['A', 'B', 'C', 'gap', 'D', 'E', 'F'].forEach(function(col) {
      if (col === 'gap') {
        html += '<div class="seat aisle-gap"></div>';
        return;
      }
      var id = prefix + r + col;
      var taken = takenSeats.has(id);
      html += '<button class="seat' + (premium ? ' premium' : '') + (taken ? ' taken' : '') + '" data-id="' + id + '" data-premium="' + premium + '"' + (taken ? ' disabled' : '') + '>' + id + '</button>';
    });
  }
  grid.innerHTML = html;
}

function setupSeatSelection() {
  var seatGrids = document.querySelectorAll('.seatgrid');
  if (seatGrids.length === 0) return;

  buildSeats('premiumRows', 2, 'P', true);
  buildSeats('economyRows', 8, 'E', false);

  document.querySelectorAll('.seatgrid').forEach(function(g) {
    g.addEventListener('click', function(e) {
      var seat = e.target.closest('.seat');
      if (!seat || seat.classList.contains('taken') || seat.classList.contains('aisle-gap')) return;
      document.querySelectorAll('.seat.selected').forEach(function(s) { s.classList.remove('selected'); });
      seat.classList.add('selected');
      selectedSeat = { id: seat.dataset.id, premium: seat.dataset.premium === 'true' };
      document.getElementById('seatSelectedText').textContent = 'Seat ' + selectedSeat.id + ' · ' + (selectedSeat.premium ? 'Premium' : 'Economy');
      document.getElementById('seatPriceText').textContent = selectedSeat.premium ? '+ ₹850' : 'Included in fare';
    });
  });

  document.getElementById('confirmSeatBtn')?.addEventListener('click', function() {
    if (!selectedSeat) {
      this.textContent = 'Pick a seat first';
      setTimeout(function() { this.textContent = 'Confirm seat'; }.bind(this), 1500);
      return;
    }
    var saved = document.getElementById('savePrefSeat').checked;
    this.textContent = saved ? 'Confirmed & saved ✓' : 'Seat confirmed ✓';
    setTimeout(function() { this.textContent = 'Confirm seat'; }.bind(this), 2000);
  });
}

// ============================================
// PART 10: LANDING PAGE - Rooms
// ============================================

var rooms = [
  { name: 'Garden View Standard', price: 4200, desc: '1 king bed, city-side garden view' },
  { name: 'Deluxe Sea View', price: 6800, desc: '1 king bed, floor-to-ceiling sea view' },
  { name: 'Executive Suite', price: 11500, desc: 'Separate living area, private balcony' },
  { name: 'Family Room', price: 8900, desc: '2 queen beds, sleeps up to 4' }
];

function renderRooms() {
  var panel = document.getElementById('roomPanel');
  if (!panel) return;

  panel.innerHTML = rooms.map(function(r) {
    return '<div class="card roomcard">' +
      '<div class="thumb">3D preview</div>' +
      '<div class="body">' +
      '<h5>' + r.name + '</h5>' +
      '<p style="font-size:13px;color:var(--slate);margin-top:4px;">' + r.desc + '</p>' +
      '<div class="price">₹' + r.price.toLocaleString('en-IN') + ' / night</div>' +
      '<button class="btn btn-outline pick-room" style="width:100%;">Select room</button>' +
      '</div></div>';
  }).join('');

  document.querySelectorAll('.pick-room').forEach(function(btn) {
    btn.addEventListener('click', function(e) {
      document.querySelectorAll('.roomcard').forEach(function(c) { c.classList.remove('picked'); });
      e.target.closest('.roomcard').classList.add('picked');
      btn.textContent = 'Selected ✓';
      document.querySelectorAll('.pick-room').forEach(function(b) {
        if (b !== btn) b.textContent = 'Select room';
      });
    });
  });
}

// ============================================
// PART 11: LANDING PAGE - Reviews
// ============================================

var reviews = [
  { name: 'Aakriti S.', rating: 5, date: '2026-06-28', body: 'Check-in was fast and the delay notification actually matched the real gate change.', helpful: 34, photos: 2 },
  { name: 'Rohit M.', rating: 4, date: '2026-07-02', body: 'Room was exactly like the 3D preview. Docked a star since breakfast timing wasn\'t clear.', helpful: 21, photos: 1 },
  { name: 'Priya K.', rating: 2, date: '2026-07-10', body: 'Refund took longer than the tracker estimated by about a day. Support was responsive though.', helpful: 9, photos: 0 },
  { name: 'Devendra P.', rating: 5, date: '2026-06-15', body: 'Price freeze saved me from a fare jump before payday.', helpful: 41, photos: 0 }
];

function renderReviews() {
  var list = document.getElementById('reviewsList');
  if (!list) return;

  var sortVal = document.getElementById('sortSelect')?.value || 'helpful';
  var sorted = reviews.slice();
  if (sortVal === 'helpful') sorted.sort(function(a, b) { return b.helpful - a.helpful; });
  if (sortVal === 'new') sorted.sort(function(a, b) { return new Date(b.date) - new Date(a.date); });
  if (sortVal === 'high') sorted.sort(function(a, b) { return b.rating - a.rating; });

  list.innerHTML = sorted.map(function(r, i) {
    return '<div class="review" style="' + (i > 0 ? 'border-top:1px solid var(--line);' : '') + '">' +
      '<div class="rev-top"><div><span class="rev-name">' + r.name + '</span><div class="stars">' + '★'.repeat(r.rating) + '☆'.repeat(5 - r.rating) + '</div></div><span class="rev-date">' + r.date + '</span></div>' +
      '<p class="rev-body">' + r.body + '</p>' +
      (r.photos > 0 ? Array(r.photos).fill(0).map(function() { return '<span class="rev-photo">PHOTO</span>'; }).join('') : '') +
      '<div class="rev-actions">' +
      '<button class="helpful-btn" data-name="' + r.name + '">👍 Helpful (' + r.helpful + ')</button>' +
      '<button class="reply-btn" data-name="' + r.name + '">Reply</button>' +
      '<button class="flag-btn" data-name="' + r.name + '">' + (r.flagged ? 'Flagged for review' : 'Flag') + '</button>' +
      '</div>' +
      '<div class="reply-box" id="reply-' + r.name.replace(/\s/g, '') + '">' +
      '<textarea placeholder="Write a reply…"></textarea>' +
      '<button class="btn btn-outline" style="margin-top:8px;">Post reply</button>' +
      '</div></div>';
  }).join('');

  document.querySelectorAll('.helpful-btn').forEach(function(b) {
    b.addEventListener('click', function() {
      reviews.find(function(x) { return x.name === b.dataset.name; }).helpful++;
      renderReviews();
    });
  });

  document.querySelectorAll('.reply-btn').forEach(function(b) {
    b.addEventListener('click', function() {
      document.getElementById('reply-' + b.dataset.name.replace(/\s/g, '')).classList.toggle('show');
    });
  });

  document.querySelectorAll('.flag-btn').forEach(function(b) {
    b.addEventListener('click', function() {
      var r = reviews.find(function(x) { return x.name === b.dataset.name; });
      r.flagged = !r.flagged;
      b.classList.toggle('on', r.flagged);
      b.textContent = r.flagged ? 'Flagged for review' : 'Flag';
    });
  });
}

function setupReviewSort() {
  document.getElementById('sortSelect')?.addEventListener('change', renderReviews);
}

// ============================================
// PART 12: LANDING PAGE - Recommendations
// ============================================

var recs = [
  { place: 'Bali, Indonesia', tag: 'Because you liked: Goa, Andaman', why: 'You\'ve booked 3 beach destinations in the last year, all rated 4★ or higher. Bali matches your preferred coastal profile.' },
  { place: 'Udaipur, Rajasthan', tag: 'Because you liked: Heritage hotels', why: 'Your last two hotel picks were heritage properties with lake or fort views. Udaipur is the top-rated match in that category.' },
  { place: 'Munnar, Kerala', tag: 'Because you liked: Mountain stays', why: 'You saved a hill-station search twice without booking. Munnar fits your budget range and the season\'s price dip.' }
];

function renderRecs() {
  var grid = document.getElementById('recGrid');
  if (!grid) return;

  grid.innerHTML = recs.map(function(r, i) {
    return '<div class="card reccard">' +
      '<div class="destthumb"><span>' + r.place.split(',')[0] + '</span></div>' +
      '<div style="font-size:12.5px;color:var(--slate);font-family:var(--mono);">' + r.tag + '</div>' +
      '<div class="why-wrap"><button class="why-btn" data-i="' + i + '">Why this recommendation?</button><div class="tooltip" id="tip-' + i + '">' + r.why + '</div></div>' +
      '<div class="rec-feedback"><button class="fb-btn" data-i="' + i + '" data-v="up">👍</button><button class="fb-btn" data-i="' + i + '" data-v="down">👎</button></div>' +
      '<div class="fb-note" id="fbnote-' + i + '"></div></div>';
  }).join('');

  document.querySelectorAll('.why-btn').forEach(function(b) {
    b.addEventListener('click', function() {
      document.getElementById('tip-' + b.dataset.i).classList.toggle('show');
    });
  });

  document.querySelectorAll('.fb-btn').forEach(function(b) {
    b.addEventListener('click', function() {
      document.querySelectorAll('.fb-btn[data-i="' + b.dataset.i + '"]').forEach(function(g) { g.classList.remove('on'); });
      b.classList.add('on');
      document.getElementById('fbnote-' + b.dataset.i).textContent = b.dataset.v === 'up' ? 'Thanks — we\'ll show more like this.' : 'Got it — we\'ll show fewer like this.';
    });
  });
}

// ============================================
// PART 13: LANDING PAGE - Tab Switching
// ============================================

function setupTabs() {
  document.querySelectorAll('.tab-btn').forEach(function(btn) {
    btn.addEventListener('click', function() {
      document.querySelectorAll('.tab-btn').forEach(function(b) { b.classList.remove('active'); });
      btn.classList.add('active');
      var isSeat = btn.dataset.tab === 'seat';
      document.getElementById('seatPanel').style.display = isSeat ? 'grid' : 'none';
      document.getElementById('roomPanel').style.display = isSeat ? 'none' : 'grid';
    });
  });
}

// ============================================
// INITIALIZATION - Run everything
// ============================================

document.addEventListener('DOMContentLoaded', function() {
  if (document.getElementById('dashContent')) {
    setupSeatModal();
    setupRoomModal();
    loadDashboard();
  }

  if (document.getElementById('boardBody')) {
    renderBoard();
    startBoardUpdates();
    drawChart();
    setupPriceFreeze();
    setupSeatSelection();
    renderRooms();
    renderReviews();
    setupReviewSort();
    renderRecs();
    setupTabs();
  }
});