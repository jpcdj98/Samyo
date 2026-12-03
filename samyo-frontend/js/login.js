(function () {
  var form = document.getElementById("login-form");
  if (!form) return;
  var msg = document.getElementById("login-message");
  var btn = form.querySelector("button");

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    Samyo.showMessage(msg, "");
    var email = form.email.value.trim();
    var password = form.password.value;
    if (!email || !password) { Samyo.showMessage(msg, "Enter your email and password.", "error"); return; }

    btn.disabled = true;
    try {
      var data = await Samyo.request("/api/auth/login", {
        method: "POST",
        body: { email: email, password: password }
      });
      Samyo.saveSession(data);
      Samyo.showMessage(msg, "Welcome, " + data.user.name + "!", "ok");
      var next = new URLSearchParams(location.search).get("next");
      var destination = next && /^[a-z0-9_-]+\.html(?:\?.*)?$/i.test(next)
        ? next
        : (data.user.role === "admin" ? "admin.html" : "shop.html");
      location.href = destination;
    } catch (err) {
      Samyo.showMessage(msg, err.message === "Failed to fetch" ? "Can’t reach the server. Is it running?" : err.message, "error");
    } finally {
      btn.disabled = false;
    }
  });
})();
