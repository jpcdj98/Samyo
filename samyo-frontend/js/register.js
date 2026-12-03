(function () {
  var form = document.getElementById("register-form");
  if (!form) return;
  var message = document.getElementById("register-message");
  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    Samyo.showMessage(message, "");
    var button = form.querySelector("button[type=submit]");
    button.disabled = true;
    try {
      var result = await Samyo.request("/api/auth/register", {
        method: "POST",
        body: {
          name: form.elements.namedItem("name").value.trim(),
          email: form.elements.namedItem("email").value.trim(),
          password: form.elements.namedItem("password").value
        }
      });
      Samyo.saveSession(result);
      Samyo.showMessage(message, "Account created. Welcome, " + result.user.name + "!", "ok");
      location.href = "shop.html";
    } catch (err) {
      Samyo.showMessage(message, err.message, "error");
    } finally {
      button.disabled = false;
    }
  });
})();
