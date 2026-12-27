const form = document.getElementById("setupForm");
const message = document.getElementById("message");

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  const token = document.getElementById("token").value;

  message.textContent = "جاري إنشاء حساب المدير...";

  try {
    const response = await fetch("/api/admin/setup", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-setup-token": token
      },
      body: JSON.stringify({ email, password })
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "تعذر إنشاء الحساب");
    }

    message.textContent = "تم إنشاء حساب المدير بنجاح.";
    form.reset();
  } catch (error) {
    message.textContent = error.message;
  }
});
