(function () {
  var tokenKey = "samyo_token";
  var userKey = "samyo_user";

  function getUser() {
    try { return JSON.parse(localStorage.getItem(userKey) || "null"); }
    catch (err) { return null; }
  }

  function clearSession() {
    localStorage.removeItem(tokenKey);
    localStorage.removeItem(userKey);
  }

  async function request(path, options) {
    options = options || {};
    var headers = Object.assign({}, options.headers || {});
    var token = localStorage.getItem(tokenKey);
    if (token) headers.Authorization = "Bearer " + token;
    if (options.body && typeof options.body !== "string") {
      headers["Content-Type"] = "application/json";
      options.body = JSON.stringify(options.body);
    }
    var response = await fetch(path, Object.assign({}, options, { headers: headers }));
    var data = {};
    if (response.status !== 204) {
      try { data = await response.json(); }
      catch (err) { data = {}; }
    }
    if (!response.ok) {
      if (response.status === 401 && token) {
        clearSession();
        updateNavigation();
      }
      var error = new Error(data.error || "Request failed. Please try again.");
      error.status = response.status;
      throw error;
    }
    return data;
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (char) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
    });
  }

  function money(value) {
    return "₱" + Number(value || 0).toLocaleString("en-PH", { maximumFractionDigits: 2 });
  }

  function productCard(product) {
    var tint = /^#[\da-f]{6}$/i.test(product.colors && product.colors.tint || "") ? product.colors.tint : "#F0EAF7";
    var bottle = /^#[\da-f]{6}$/i.test(product.colors && product.colors.bottle || "") ? product.colors.bottle : "#CBB8F0";
    var size = product.sizes && product.sizes.find(function (item) { return item.ml === 50; }) || (product.sizes || [])[0];
    return '<article class="product-card">' +
      '<a class="product-card__art" href="product.html?id=' + encodeURIComponent(product.slug) +
      '" style="--tint:' + tint + ';--bottle:' + bottle + '" aria-label="View ' + escapeHtml(product.name) + '">' +
      '<svg class="bottle" viewBox="0 0 100 150" aria-hidden="true"><use href="#bottle"/></svg></a>' +
      '<h3>' + escapeHtml(product.name) + '</h3><p class="product-card__meta">' +
      escapeHtml(product.category) + (size ? " · " + size.ml + " ml" : "") + '</p>' +
      '<div class="product-card__footer"><span class="price">' + (size ? money(size.price) : "See sizes") +
      '</span><a class="btn btn--ghost" href="product.html?id=' + encodeURIComponent(product.slug) + '">View</a></div></article>';
  }

  async function updateNavigation() {
    var nav = document.querySelector(".nav");
    if (!nav) return;
    var user = getUser();
    var loginLink = nav.querySelector('a[href="login.html"], a[href="account.html"]');
    var cartLink = nav.querySelector('a[href="cart.html"]');
    if (loginLink && user) {
      loginLink.textContent = "Account";
      loginLink.href = "account.html";
      var logout = nav.querySelector("[data-logout]");
      if (!logout) {
        logout = document.createElement("button");
        logout.type = "button";
        logout.className = "nav__link nav__logout";
        logout.dataset.logout = "true";
        logout.textContent = "Log out";
        logout.addEventListener("click", function () {
          clearSession();
          location.href = "index.html";
        });
        nav.appendChild(logout);
      }
      if (user.role === "admin" && !nav.querySelector('a[href="admin.html"]')) {
        var adminLink = document.createElement("a");
        adminLink.className = "nav__link";
        adminLink.href = "admin.html";
        adminLink.textContent = "Admin";
        nav.appendChild(adminLink);
      }
      if (user.role !== "admin") {
        var unauthorizedAdminLink = nav.querySelector('a[href="admin.html"]');
        if (unauthorizedAdminLink) unauthorizedAdminLink.remove();
      }
    } else if (loginLink) {
      loginLink.textContent = "Login";
      loginLink.href = "login.html";
      var oldLogout = nav.querySelector("[data-logout]");
      if (oldLogout) oldLogout.remove();
      var oldAdmin = nav.querySelector('a[href="admin.html"]');
      if (oldAdmin) oldAdmin.remove();
    }
    if (cartLink) {
      var badge = cartLink.querySelector(".nav__badge");
      if (badge) badge.textContent = "0";
      if (user && localStorage.getItem(tokenKey)) {
        try {
          var result = await request("/api/cart");
          if (badge) badge.textContent = String(result.cart.count);
        } catch (err) {
          if (badge) badge.textContent = "!";
          console.error("Could not load cart count:", err);
        }
      }
    }
  }

  function showMessage(element, message, kind) {
    if (!element) return;
    element.textContent = message || "";
    element.className = "form-message" + (kind ? " form-message--" + kind : "");
  }

  window.Samyo = {
    request: request,
    getUser: getUser,
    saveSession: function (data) {
      localStorage.setItem(tokenKey, data.token);
      localStorage.setItem(userKey, JSON.stringify(data.user));
    },
    updateUser: function (user) {
      localStorage.setItem(userKey, JSON.stringify(user));
      updateNavigation();
    },
    clearSession: clearSession,
    updateNavigation: updateNavigation,
    escapeHtml: escapeHtml,
    money: money,
    productCard: productCard,
    showMessage: showMessage,
    requireUser: function () {
      if (localStorage.getItem(tokenKey) && getUser()) return true;
      var next = location.pathname.split("/").pop() + location.search;
      location.href = "login.html?next=" + encodeURIComponent(next);
      return false;
    }
  };

  updateNavigation();
})();
