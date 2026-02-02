
const toggleButtonSpinner = (button, show) => {
    const spinner = button.querySelector(".spinner-border");
    if (!spinner) return;

    show
        ? (spinner.classList.remove("d-none"), button.disabled = true)
        : (spinner.classList.add("d-none"), button.disabled = false);
};

window.showOtpToast = (message, {
    duration = 3000,
    background = "#198754",   // default green
    color = "#fff",
    position = "bottom-right", // default
    offsetX = "20px",
    offsetY = "20px",
} = {}) => {

    const otptoast = document.createElement("div");
    otptoast.textContent = message;

    const positionStyles = {
        "bottom-right": { bottom: offsetY, right: offsetX },
        "bottom-left": { bottom: offsetY, left: offsetX },
        "top-right": { top: offsetY, right: offsetX },
        "top-left": { top: offsetY, left: offsetX },
        "center": {
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
        },
    };

    Object.assign(otptoast.style, {
        position: "fixed",
        padding: "12px 18px",
        background,
        color,
        borderRadius: "8px",
        fontSize: "15px",
        boxShadow: "0 4px 10px rgba(0,0,0,0.25)",
        opacity: "1",
        transition: "opacity 0.4s ease",
        zIndex: "9999",
        maxWidth: "260px",
        lineHeight: "1.4",
        ...positionStyles[position],
    });

    document.body.appendChild(otptoast);

    setTimeout(() => {
        otptoast.style.opacity = "0";
        setTimeout(() => otptoast.remove(), 400);
    }, duration);
};


//login toggle password
document.addEventListener("DOMContentLoaded", () => {
    const togglePassword = document.querySelector("#togglePassword");
    const passwordField = document.querySelector("#pwd");
    if (togglePassword && passwordField) {
        togglePassword.addEventListener("click", () => {
            const type = passwordField.type === "password" ? "text" : "password";
            passwordField.type = type;

            // Toggle FontAwesome icons
            togglePassword.classList.toggle("fa-eye");
            togglePassword.classList.toggle("fa-eye-slash");
        });
    }
});

// login form
document.addEventListener("DOMContentLoaded", () => {
    const form = document.querySelector("#loginForm");
    if (form) {
        localStorage.removeItem("selectedLocation");
        const emailInput = document.querySelector("#email");
        const passwordInput = document.querySelector("#pwd");
        const emailError = document.querySelector("#emailError");
        const emailEmptyError = document.querySelector("#emptyEmailError");
        const pwdError = document.querySelector("#pwdError");
        // const rememberCheck = document.querySelector("#remember");
        const loginBtn = document.querySelector("#loginBtn");
        const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

        const validateForm = () => {
            let valid = true;
            if (emailInput.value.trim() === "") {
                emailEmptyError.classList.remove("d-none");
                emailError.classList.add("d-none");
                valid = false;
            } else {
                emailEmptyError.classList.add("d-none");
                if (!isValidEmail(emailInput.value.trim())) {
                    emailError.classList.remove("d-none");
                    valid = false;
                } else {
                    emailError.classList.add("d-none");
                }
            }
            if (passwordInput.value.trim() === "") {
                pwdError.classList.remove("d-none");
                valid = false;
            } else {
                pwdError.classList.add("d-none");
            }
            // if (!rememberCheck.checked) {
            //     valid = false;
            // }
            loginBtn.disabled = !valid;
        }

        emailInput.addEventListener("input", validateForm);
        passwordInput.addEventListener("input", validateForm);
        // rememberCheck.addEventListener("change", validateForm);

        // // Show a toast when network changes
        // window.electronAPI.onNetworkChange((isOnline) => {
        //     if (isOnline) {
        //         window.electronAPI.showMessage("Internet connected");
        //     } else {
        //         window.electronAPI.showMessage("No internet connection");
        //     }
        // });

        // Show offline message immediately if offline
        // if (!navigator.onLine) {
        //     window.electronAPI.showMessage("You are offline. Please connect to internet.");
        // }

        form.addEventListener("submit", (e) => {
            e.preventDefault();
            validateForm();
            // Stop if offline
            if (!navigator.onLine) {
                window.electronAPI.showMessage("No internet connection");
                return;
            }
            const payload = {
                email: emailInput.value.trim(),
                password: passwordInput.value.trim()
            }
            // Show spinner
            toggleButtonSpinner(loginBtn, true);
            fetch('https://api.brioq.com/user/login', {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(payload),

            })
                .then((res) => res.json())
                .then(data => {
                    if (data.success) {
                        localStorage.setItem("authToken", data.token);
                        const token = data.token;
                        localStorage.setItem("studentId", data.id);
                        localStorage.setItem("data", JSON.stringify(data));
                        localStorage.setItem("showLoginToast", "true")
                        // setTimeout(() => {
                        //     window.electronAPI.sendUserIdToMain();
                        // }, 1000);
                        fetch("https://api.brioq.com/user/userStatus", {
                            method: "GET",
                            headers: {
                                "Content-Type": "application/json",
                                "Authorization": `Bearer ${token}`
                            },
                        })
                            .then((res) => res.json())
                            .then((data) => {
                                if (data.progressStage !== "approved") {
                                    window.electronAPI.navigate("uniqueId");
                                }
                                if (data.progressStage === "approved") {
                                    window.electronAPI.navigate("index");
                                }
                            });

                    } else {
                        window.electronAPI.showMessage(data.error || data.message);
                    }
                })
                .catch(err => {
                    console.error("Error verifying OTP:", err);
                    window.electronAPI.showMessage("Something went wrong. Please try again later.");
                }).finally(() => {
                    // Hide spinner
                    toggleButtonSpinner(loginBtn, false);
                });
        });
    }
});

// otp
document.addEventListener("DOMContentLoaded", () => {
    const otpInputs = document.querySelectorAll(".otp-input");
    const otpForm = document.querySelector("#otpForm");
    const otpBtn = document.querySelector("#otpBtn");
    const resendOtp = document.querySelector("#resendOtp");
    const timerEl = document.querySelector("#timer");
    const textEl = document.querySelector("#resendText");
    const otpMessage = document.getElementById("otpMessage");

    if (!otpBtn || !resendOtp || !otpForm || !timerEl || !textEl || !otpMessage) return;

    let countdown;
    let timeLeft = 59;
    const formatTime = (seconds) => {
        const m = String(Math.floor(seconds / 60)).padStart(2, "0");
        const s = String(seconds % 60).padStart(2, "0");
        return `${m}:${s}`;
    };
    const startTimer = () => {
        resendOtp.disabled = true;
        timeLeft = 59;
        textEl.textContent = "Resend OTP in:";
        timerEl.textContent = formatTime(timeLeft);
        countdown = setInterval(() => {
            timeLeft--;
            timerEl.textContent = formatTime(timeLeft)
            if (timeLeft <= 0) {
                clearInterval(countdown);
                timerEl.textContent = "";
                textEl.textContent = "Didn’t receive OTP ?";
                resendOtp.disabled = false;
            }
        }, 1000)
    };
    startTimer();

    const purpose = sessionStorage.getItem("otpPurpose");
    const email = sessionStorage.getItem("forgotEmail") || sessionStorage.getItem("registerEmail");

    const getPayload = () => ({
        email: email,
        isRegistration: purpose === "forgotPassword" ? false : true,
    });

    const showOtpMessage = (message, type = "error") => {
        otpMessage.textContent = message;
        otpMessage.className = `text-center my-2 text-${type === "error" ? "danger" : "success"}`;
    };

    resendOtp.addEventListener("click", (e) => {
        e.preventDefault();
        resendOtp.disabled = true;
        toggleButtonSpinner(resendOtp, true);
        const payload = getPayload();
        // Show spinner
        // toggleButtonSpinner(resendOtp, true)
        fetch("https://api.brioq.com/user/sendOtp", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(payload),
        })
            .then((res) => res.json())
            .then((data) => {
                if (data.success === true) {
                    window.electronAPI.showMessage(data.message);
                    startTimer();
                } else {
                    window.electronAPI.showMessage(data.message || data.error);
                }
            })
            .catch(err => {
                console.error("Error verifying OTP:", err);
                window.electronAPI.showMessage("Something went wrong. Please try again later.");
            }).finally(() => {
                toggleButtonSpinner(resendOtp, false)
            });
    })
    otpInputs.forEach((input, index) => {
        input.addEventListener("input", (e) => {
            // Only allow digits
            input.value = input.value.replace(/[^0-9]/g, "");

            if (input.value.length === 1 && index < otpInputs.length - 1) {
                otpInputs[index + 1].focus();
            }

            // Enable button only when all 4 inputs are filled
            const allFilled = [...otpInputs].every(inp => inp.value.length === 1);
            otpBtn.disabled = !allFilled;
        });

        // Optional: handle backspace to move to previous input
        input.addEventListener("keydown", (e) => {
            if (e.key === "Backspace" && input.value === "" && index > 0) {
                otpInputs[index - 1].focus();
            }
        });
    });
    otpForm.addEventListener("submit", (e) => {
        e.preventDefault();

        const otpValue = [...otpInputs].map(input => input.value).join('');
        if (otpValue.length !== 4) {
            window.electronAPI.showMessage("Please enter a valid 4-digit OTP");
            return;
        }
        if (purpose === "forgotPassword") {
            const payload = {
                email: email,
                isRegistration: false,
                otp: otpValue,
            }
            toggleButtonSpinner(otpBtn, true)
            fetch('https://api.brioq.com/user/validateOtp', {
                method: "POST",
                headers: {
                    "Content-type": "application/json"
                },
                body: JSON.stringify(payload),
            })
                .then((res) => res.json())
                .then((data) => {
                    if (data.success === true) {
                        // window.location.href = "/newPassword.html"
                        window.electronAPI.navigate("newPassword");
                    } else {
                        // window.electronAPI.showMessage(data.error || data.message);
                        showOtpMessage(data.error || data.message, data.success ? "success" : "error");
                        otpForm.reset();
                    }

                }).catch(err => {
                    console.error("Error verifying OTP:", err);
                    window.electronAPI.showMessage("Something went wrong. Please try again later.");
                }).finally(() => {
                    toggleButtonSpinner(otpBtn, false)
                })
        } else {
            const savedData = JSON.parse(sessionStorage.getItem("savedRegisterData") || {});

            const payload = {
                ...savedData,
                email: email,
                otp: otpValue,
                isRegistration: true,
                age: Number(savedData.age),
                level: Number(savedData.level),
                state: "",
                city: ""
            }
            toggleButtonSpinner(otpBtn, true)
            fetch('https://api.brioq.com/user/validateOtp', {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(payload),
            })
                .then((res) => res.json())
                .then((data) => {
                    if (data.success === true) {
                        // const modalElement = document.getElementById("successfulOTP");
                        // const modal = new bootstrap.Modal(modalElement, {
                        //     backdrop: "static",
                        //     keyboard: false
                        // });
                        // modal.show();
                        sessionStorage.removeItem("registerEmail");
                        sessionStorage.removeItem("savedRegisterData");
                        if (data.token) {
                            localStorage.setItem("authToken", data.token)
                        }
                        window.electronAPI.navigate("uniqueId");
                    } else {
                        // window.electronAPI.showMessage(data.error || data.message);
                        showOtpMessage(data.error || data.message, data.success ? "success" : "error");
                        otpForm.reset();
                    }
                })
                .catch(err => {
                    console.error("Error verifying OTP:", err);
                    window.electronAPI.showMessage("Something went wrong. Please try again later.");
                }).finally(() => {
                    toggleButtonSpinner(otpBtn, false)
                })

        }
    });
});

// register form
document.addEventListener("DOMContentLoaded", () => {
    const registerForm = document.querySelector("#registerForm");
    if (!registerForm) return;

    const inputs = {
        level: registerForm.querySelector("#level"),
        firstName: registerForm.querySelector("#firstName"),
        lastName: registerForm.querySelector("#lastName"),
        email: registerForm.querySelector("#emailAddress"),
        password: registerForm.querySelector("#password"),
        mobile: registerForm.querySelector("#mobile"),
        age: registerForm.querySelector("#age"),
        gender: registerForm.querySelector("#gender"),
        checkbox: registerForm.querySelector("#agree"),
        location: registerForm.querySelector("#location"),
    };

    const registerBtn = registerForm.querySelector('button[type="submit"]');
    const togglePassword = document.querySelector("#togglePassword");

    /* --------------------------------------------------
       🔁 RESTORE DATA WHEN COMING BACK FROM OTP PAGE
    -------------------------------------------------- */
    const savedRegisterData = sessionStorage.getItem("savedRegisterData");
    const savedEmail = sessionStorage.getItem("registerEmail");
    const savedPassword = sessionStorage.getItem("tempPassword");
    const savedAgree = sessionStorage.getItem("registerAgree");

    if (savedRegisterData) {
        const data = JSON.parse(savedRegisterData);
        Object.entries(data).forEach(([key, value]) => {
            if (inputs[key]) {
                inputs[key].value = value;
            }
        });
    }

    if (savedEmail && inputs.email) {
        inputs.email.value = savedEmail;
    }

    if (savedPassword && inputs.password) {
        inputs.password.value = savedPassword;
    }

    if (savedAgree !== null && inputs.checkbox) {
        inputs.checkbox.checked = savedAgree === "true";
    }

    // Save password live
    inputs.password.addEventListener("input", () => {
        sessionStorage.setItem("tempPassword", inputs.password.value);
    });

    // Toggle password
    if (togglePassword && inputs.password) {
        togglePassword.addEventListener("click", () => {
            const type =
                inputs.password.getAttribute("type") === "password" ? "text" : "password";
            inputs.password.setAttribute("type", type);
            togglePassword.classList.toggle("fa-eye");
            togglePassword.classList.toggle("fa-eye-slash");
        });
    }

    // Validators
    const validators = {
        level: v => /^\d+$/.test(v) && +v >= 1 && +v <= 10,
        firstName: v => /^[A-Za-z]{2,15}$/.test(v),
        lastName: v => /^[A-Za-z]{1,15}$/.test(v),
        email: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
        password: v => /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,16}$/.test(v),
        mobile: v => /^\d{10}$/.test(v),
        age: v => /^\d{1,2}$/.test(v) && +v >= 4 && +v <= 18,
        checkbox: checked => checked === true,
        gender: v => v.trim() !== "",
        location: v => v.trim() !== "",
    };

    const messages = {
        level: "Level must be a number between 1 and 10",
        firstName: "First Name should be 2 to 15 letters only",
        lastName: "Last Name should be 1 to 15 letters only",
        email: "Enter a valid email address",
        password:
            "Password must be 8 to 16 characters and include 1 uppercase, lowercase, number and special character",
        mobile: "Enter a valid 10 digit mobile number",
        age: "Age must be between 4 to 18",
        gender: "Please select a Gender",
        location: "Please select a location",
        checkbox: "You must agree to terms",
    };

    const validateField = (key, el, errorEl) => {
        let value = key === "checkbox" ? el.checked : el.value.trim();

        if (!value) {
            errorEl.textContent =
                key === "checkbox"
                    ? messages.checkbox
                    : `${key.replace(/([A-Z])/g, " $1")} is required`;
            return false;
        }

        if (!validators[key](value)) {
            errorEl.textContent = messages[key];
            return false;
        }

        errorEl.textContent = "";
        return true;
    };

    const updateSubmitState = () => {
        const allValid = Object.entries(inputs).every(([key, el]) => {
            const value = key === "checkbox" ? el.checked : el.value.trim();
            return value && validators[key](value);
        });
        registerBtn.disabled = !allValid;
    };

    Object.entries(inputs).forEach(([key, el]) => {
        const errorEl = el.closest(".mb-2").querySelector(".error");

        el.addEventListener("blur", () => {
            validateField(key, el, errorEl);
            updateSubmitState();
        });

        el.addEventListener("input", () => {
            validateField(key, el, errorEl);
            updateSubmitState();
        });

        // 👇 IMPORTANT for checkbox click
        if (key === "checkbox") {
            el.addEventListener("change", () => {
                updateSubmitState();
            });
        }
    });

    registerForm.addEventListener("submit", (e) => {
        e.preventDefault();

        let allValid = true;
        let firstInvalid = null;

        Object.entries(inputs).forEach(([key, el]) => {
            const errorEl = el.closest(".mb-2").querySelector(".error");
            if (!validateField(key, el, errorEl)) {
                allValid = false;
                if (!firstInvalid) firstInvalid = el;
            }
        });

        if (!allValid) {
            firstInvalid.focus();
            return;
        }

        const formData = {};
        Object.entries(inputs).forEach(([key, el]) => {
            if (key !== "checkbox") {
                formData[key] = el.value.trim();
            }
        });

        toggleButtonSpinner(registerBtn, true);

        fetch("https://api.brioq.com/user/sendOtp", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: formData.email, isRegistration: true }),
        })
            .then(res => res.json())
            .then(data => {
                if (data.success) {
                    const { email, ...rest } = formData;

                    sessionStorage.setItem("registerEmail", email);
                    sessionStorage.setItem("savedRegisterData", JSON.stringify(rest));
                    sessionStorage.setItem("registerAgree", inputs.checkbox.checked);

                    showOtpToast("OTP sent successfully!", { background: "#198754" });

                    setTimeout(() => {
                        window.electronAPI.navigate("otp");
                    }, 800);
                } else {
                    window.electronAPI.showMessage(data.message);
                }
            })
            .finally(() => toggleButtonSpinner(registerBtn, false));
    });

    // 🔁 Final re-validation after restore
    setTimeout(updateSubmitState, 100);
});



// forgot password
document.addEventListener("DOMContentLoaded", () => {
    const emailForm = document.querySelector("#forgotPassword");
    if (!emailForm) return; // safe for global script

    const emailInput = emailForm.querySelector("#email");
    const emailBtn = emailForm.querySelector("#forgotBtn");
    const errorEl = emailInput.closest("div").querySelector(".error");

    const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

    // Ensure disabled on load
    emailBtn.disabled = true;

    const validate = () => {
        const email = emailInput.value.trim();

        // 1) Empty check
        if (!email) {
            errorEl.textContent = "Email is required";
            emailBtn.disabled = true;
            return false;
        }

        // 2) Pattern check
        if (!isValidEmail(email)) {
            errorEl.textContent = "Enter a valid email address";
            emailBtn.disabled = true;
            return false;
        }

        // Valid
        errorEl.textContent = "";
        emailBtn.disabled = false;
        return true;
    };

    const savedEmail = sessionStorage.getItem("forgotEmail");
    if (savedEmail) {
        emailInput.value = savedEmail;
        validate(); // enable button + clear error
    }

    // Validate on blur (covers: focus out without typing)
    emailInput.addEventListener("blur", validate);

    // Live validation while typing
    emailInput.addEventListener("input", validate);

    // Validate on change (covers browser autofill)
    emailInput.addEventListener("change", validate);

    // Submit
    emailForm.addEventListener("submit", (e) => {
        e.preventDefault();

        if (!validate()) {
            emailInput.focus();
            return;
        }
        const payload = {
            email: emailInput.value.trim(),
            isRegistration: false,
        }
        toggleButtonSpinner(emailBtn, true);
        fetch("https://api.brioq.com/user/sendOtp", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(payload),
        })
            .then((res) => res.json())
            .then(data => {
                if (data.success) {

                    sessionStorage.setItem("otpPurpose", "forgotPassword");
                    sessionStorage.setItem("forgotEmail", emailInput.value);
                    // window.location.href = "/otp.html"
                    // Show toast first
                    showOtpToast("OTP sent successfully!", { background: "#198754" });

                    // Navigate AFTER toast appears
                    setTimeout(() => {
                        window.electronAPI.navigate("otp");
                    }, 800);   // 0.8 sec delay
                } else {
                    window.electronAPI.showMessage(data.error || data.message)
                }
            })
            .catch(err => {
                console.error("Error sending OTP:", err);
            }).finally(() => {
                toggleButtonSpinner(emailBtn, false)
            })
    });
});

// create new password
document.addEventListener("DOMContentLoaded", () => {
    const form = document.querySelector("#newPassword");
    if (!form) return;

    const password = form.querySelector("#password");
    const cPassword = form.querySelector("#cPassword");
    const resetBtn = form.querySelector("#resetPasswordBtn");

    const passError = password.closest("div").querySelector(".error");
    const cPassError = cPassword.closest("div").querySelector(".error");

    const passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,16}$/;

    const validatePasswords = () => {
        let isValid = true;

        passError.textContent = "";
        cPassError.textContent = "";

        // Password validation
        if (!password.value) {
            isValid = false;
        } else if (!passwordPattern.test(password.value)) {
            passError.textContent =
                "Password must be 8 to 16 characters and include 1 uppercase, lowercase, number, and special character";
            isValid = false;
        }

        // Confirm password validation
        if (!cPassword.value) {
            isValid = false;
        } else if (cPassword.value !== password.value) {
            cPassError.textContent = "Passwords do not match.";
            isValid = false;
        }

        resetBtn.disabled = !isValid;
        return isValid;
    };

    // Show empty error only on blur
    password.addEventListener("blur", () => {
        if (!password.value) {
            passError.textContent = "Password is required.";
        }
    });

    cPassword.addEventListener("blur", () => {
        if (!cPassword.value) {
            cPassError.textContent = "Confirm password is required.";
        }
    });

    // Validate as user types
    [password, cPassword].forEach(input =>
        input.addEventListener("input", validatePasswords)
    );

    // Final validation on submit
    form.addEventListener("submit", (e) => {
        e.preventDefault();
        if (!validatePasswords()) {
            if (!password.value) {
                password.focus();
            } else if (!cPassword.value) {
                cPassword.focus();
            }
        }
        const email = sessionStorage.getItem("forgotEmail");
        const payload = {
            email: email,
            newPassword: password.value.trim()
        }
        toggleButtonSpinner(resetBtn, true);
        fetch("https://api.brioq.com/user/updatePassword", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(payload),
        })
            .then((res) => res.json())
            .then(data => {
                if (data.success === true) {
                    sessionStorage.removeItem("forgotEmail");
                    sessionStorage.removeItem("otpPurpose")
                    const modalElement = document.getElementById("myModal");
                    const myModal = new bootstrap.Modal(modalElement, {
                        backdrop: "static",
                        keyboard: false,
                    });
                    myModal.show();
                    // window.electronAPI.showMessage("Password successfully submitted!");
                    const continueBtn = modalElement.querySelector("button[data-bs-dismiss = 'modal'")
                    continueBtn.addEventListener("click", () => {
                        // window.location.href = "/login.html"
                        window.electronAPI.navigate("login");
                    });
                } else {
                    window.electronAPI.showMessage(data.message)
                }
            })
            .catch(err => {
                console.error("Error sending OTP:", err);
            }).finally(() => {
                toggleButtonSpinner(resetBtn, false);

            })
    });
    const toggles = form.querySelectorAll(".togglePassword");
    toggles.forEach(toggle => {
        toggle.addEventListener("click", () => {
            // Match toggle to its sibling input field
            const input = toggle.previousElementSibling;

            if (input) {
                const type = input.type === "password" ? "text" : "password";
                input.type = type;

                // Toggle FontAwesome icon
                toggle.classList.toggle("fa-eye");
                toggle.classList.toggle("fa-eye-slash");
            }
        });
    });
});

//Unique ID
document.addEventListener("DOMContentLoaded", () => {
    const form = document.querySelector("#UniqueForm");
    if (!form) return;
    const uniqueInput = document.querySelector("#uniqueID");
    const errorEl = uniqueInput.closest("div").querySelector(".error");
    const uniqueBtn = document.querySelector("#uniqueBtn");

    const validateUniqueID = () => {
        const value = uniqueInput.value.trim();

        if (!value) {
            errorEl.textContent = "Unique ID is required";
            uniqueBtn.disabled = true;
            return false;
        }
        if (value.length < 6) {
            errorEl.textContent = "Unique ID must be at least 6 characters";
            uniqueBtn.disabled = true;
            return false;
        }

        errorEl.textContent = "";
        uniqueBtn.disabled = false;
        return true;
    }

    uniqueInput.addEventListener("input", () => {
        errorEl.textContent = "";
        validateUniqueID();
    });
    uniqueInput.addEventListener("blur", validateUniqueID);

    form.addEventListener("submit", (e) => {
        e.preventDefault();
        if (!validateUniqueID()) {
            uniqueInput.focus();
            return;
        }
        const token = localStorage.getItem("authToken");
        if (!token) {
            window.electronAPI.showMessage("Token not found please register first");
            return;
        }
        const payload = {
            accessKey: uniqueInput.value.trim(),
        }
        toggleButtonSpinner(uniqueBtn, true);
        fetch("https://api.brioq.com/user/validateAccessKey", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify(payload),
        })
            .then((res) => res.json())
            .then(data => {
                if (data.success) {
                    window.electronAPI.navigate("approval");
                } else {
                    window.electronAPI.showMessage(data.error || data.message)
                }
            })
            .catch(err => {
                console.error("Error:", err);
                window.electronAPI.showMessage("Something went wrong, try again later");
            }).finally(() => {
                toggleButtonSpinner(uniqueBtn, false);
            });
    });
});


// Count X
document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("startTest");
    if (!form) return;
    const categoryInputs = document.querySelectorAll("input[name='category']");
    const categoryContainer = document.getElementById("categoryContainer");
    const oop = document.getElementById("OOP");
    const digit1Div = document.getElementById("digit1Div");
    const digitOne = document.getElementById("Digits");
    const digit2Div = document.getElementById("digit2Div");
    const substractionDiv = document.getElementById("substractionDiv");
    const subsDigits = document.getElementById("subsDigits");
    const rowsDiv = document.getElementById("rowsDiv");
    const bys = document.getElementById("BYS");
    const time = document.getElementById("Time");
    const nq = document.getElementById("NQ");
    const tpqSpan = document.getElementById("TPQ");
    const tpqRow = tpqSpan.parentElement || null;
    const startBtn = document.querySelector(".startGameButton");

    // Error containers
    function createError(el, id) {
        let span = document.createElement("span");
        span.className = "text-danger small d-block mt-1";
        span.id = id;
        if (el.id === "categoryContainer") {
            const wrapperDiv = document.createElement("div");
            wrapperDiv.className = "col-sm-10";
            wrapperDiv.appendChild(span);
            el.appendChild(wrapperDiv);
        } else {
            el.parentNode.appendChild(span);
        }
        return span;
    }
    const categoryError = createError(categoryContainer, "categoryError");
    const oopError = createError(oop, "oopError");
    const digitsError = createError(document.getElementById("Digits"), "digitsError");
    const digits2Error = createError(document.getElementById("Digits2"), "digits2Error");
    const subsDigitsError = createError(document.getElementById("subsDigits"), "subsDigitsError");
    const rowsError = createError(document.getElementById("Rows"), "rowsError");
    const timeError = createError(time, "timeError");
    const nqError = createError(nq, "nqError");

    // Initially hide BYS and TPQ
    bys.style.display = "none";
    tpqSpan.style.display = "none";
    tpqRow.style.display = "none";

    // ⭐ ADDED — Only allow 2,3,4 digits for division
    function handleDivisionDigitOptions() {
        const digit1Select = document.getElementById("Digits");

        if (oop.value === "division") {
            [...digit1Select.options].forEach(opt => opt.hidden = true);

            const allowed = [2, 3, 4];

            allowed.forEach(val => {
                const opt = [...digit1Select.options].find(o => Number(o.value) === val);
                if (opt) opt.hidden = false;
            });

            if (!allowed.includes(Number(digit1Select.value))) {
                digit1Select.value = "";
            }
        } else {
            [...digit1Select.options].forEach(opt => opt.hidden = false);
        }
    }

    // Handle OOP selection → show/hide fields
    oop.addEventListener("change", () => {

        handleDivisionDigitOptions(); // ⭐ ADDED

        bys.style.display = "flex";

        if (["addition", "Ninja"].includes(oop.value)) {
            digit1Div.style.display = "block";
            rowsDiv.style.display = "block";
            digit2Div.style.display = "none";
            substractionDiv.style.display = "none";
        } else if (oop.value === "addandsub") {
            digit1Div.style.display = "block";
            rowsDiv.style.display = "block";
            digit2Div.style.display = "none";
            substractionDiv.style.display = "none";
        } else if (oop.value === "subtraction") {
            digit1Div.style.display = "none";
            rowsDiv.style.display = "block";
            digit2Div.style.display = "none";
            substractionDiv.style.display = "block";
        } else if (["multiplication", "division", "mulanddiv"].includes(oop.value)) {
            digit1Div.style.display = "block";
            digit2Div.style.display = "block";
            rowsDiv.style.display = "none";
            substractionDiv.style.display = "none";
        } else if (["table", "square", "cubes"].includes(oop.value)) {
            digit1Div.style.display = "block";
            digit2Div.style.display = "none";
            rowsDiv.style.display = "none";
            substractionDiv.style.display = "none";
        } else {
            bys.style.display = "none";
        }
        validateForm();
    });

    // ⭐ ADDED — update division digit1 options when digit changes
    digitOne.addEventListener("change", handleDivisionDigitOptions);



    const handleNQRestriction = () => {
        if (["square", "cubes"].includes(oop.value) && digitOne.value === "1") {
            nq.value = "5";
            [...nq.options].forEach(opt => {
                opt.hidden = opt.value !== "5" && opt.value !== "";
            });
        } else {
            [...nq.options].forEach(opt => opt.hidden = false);
            nq.disabled = false;
        }
    };

    const updateTPQ = () => {
        const timeVal = parseInt(time?.value);
        const nqVal = parseInt(nq?.value);

        if (timeVal && nqVal) {
            const totalSeconds = timeVal * 60;
            const perQ = Math.floor(totalSeconds / nqVal);

            if (perQ > 0) {
                const minutes = Math.floor(perQ / 60);
                const seconds = perQ % 60;

                const display = [
                    minutes > 0 ? `${minutes} min` : '',
                    seconds > 0 ? `${seconds} sec` : ''
                ].filter(Boolean).join(' ');

                tpqSpan.textContent = display;
                tpqSpan.style.display = "inline-block";
                tpqRow.style.display = "block";
            } else {
                tpqSpan.textContent = "";
                tpqSpan.style.display = "none";
                tpqRow.style.display = "none";
            }
        } else {
            tpqSpan.textContent = "";
            tpqSpan.style.display = "none";
            tpqRow.style.display = "none";
        }
    };

    time.addEventListener("change", () => { updateTPQ(); validateForm(); });
    nq.addEventListener("change", () => { updateTPQ(); validateForm(); });

    // ====== CR CODE START ======

    function updateRowsForDigits() {
        if (!["subtraction", "addandsub"].includes(oop.value)) return;

        const rowsSelect = document.getElementById("Rows");
        const digitVal = parseInt(digitOne.value || subsDigits.value);

        [...rowsSelect.options].forEach(opt => opt.hidden = true);

        let allowed = [];
        if (digitVal === 1) allowed = [5];
        if (digitVal === 2) allowed = [5, 10];
        if (digitVal === 3) allowed = [5, 10, 15];
        if (digitVal === 4) allowed = [5, 10, 15, 25];

        allowed.forEach(val => {
            const opt = [...rowsSelect.options].find(o => Number(o.value) === val);
            if (opt) opt.hidden = false;
        });

        if (!allowed.includes(Number(rowsSelect.value))) {
            rowsSelect.value = "";
        }
    }

    function handleCRforRows() {
        const rowsSelect = document.getElementById("Rows");

        const isCRCase = ["subtraction", "addandsub"].includes(oop.value);

        if (isCRCase) {
            rowsSelect.disabled = true;

            if (digitOne.value || subsDigits.value) {
                rowsSelect.disabled = false;
                updateRowsForDigits();
            }
        } else {
            rowsSelect.disabled = false;
            [...rowsSelect.options].forEach(opt => opt.hidden = false);
        }
    }

    // ====== CR CODE END ======


    function handleDivisionDigit2() {
        const digitVal = parseInt(digitOne.value);
        const digit2Select = document.getElementById("Digits2");

        [...digit2Select.options].forEach(opt => opt.hidden = true);
        digit2Select.value = "";

        if (oop.value !== "division") {
            digit2Select.disabled = false;
            [...digit2Select.options].forEach(opt => opt.hidden = false);
            return;
        }

        if (!digitVal) {
            digit2Select.disabled = true;
            return;
        }

        digit2Select.disabled = false;

        let allowed = [];

        if (digitVal === 2) {
            allowed = [1];
        }
        if (digitVal === 3 || digitVal === 4) {
            allowed = [1, 2];
        }

        allowed.forEach(val => {
            const opt = [...digit2Select.options].find(o => Number(o.value) === val);
            if (opt) opt.hidden = false;
        });

        if (!allowed.includes(Number(digit2Select.value))) {
            digit2Select.value = allowed[0];
        }
    }

    // ⭐ LISTENERS FOR DIVISION
    oop.addEventListener("change", handleDivisionDigit2);
    digitOne.addEventListener("change", handleDivisionDigit2);

    // Validation function
    function validateForm() {
        let valid = true;

        [categoryError, oopError, digitsError, digits2Error, subsDigitsError, rowsError, timeError, nqError]
            .forEach(e => e.textContent = "");

        const categorySelected = [...categoryInputs].some(c => c.checked);
        if (!categorySelected) {
            categoryError.textContent = "Category is required";
            valid = false;
        }

        if (!oop.value) {
            oopError.textContent = "Order is required";
            valid = false;
        }

        if (bys.style.display !== "none") {
            if (digit1Div.style.display !== "none" && !document.getElementById("Digits").value) {
                digitsError.textContent = "Digits required";
                valid = false;
            }
            if (digit2Div.style.display !== "none" && !document.getElementById("Digits2").value) {
                digits2Error.textContent = "Digits Required";
                valid = false;
            }
            if (substractionDiv.style.display !== "none" && !document.getElementById("subsDigits").value) {
                subsDigitsError.textContent = "Digits Required";
                valid = false;
            }
            if (rowsDiv.style.display !== "none" && !document.getElementById("Rows").value) {
                rowsError.textContent = "Rows required";
                valid = false;
            }
        }

        if (!time.value) {
            timeError.textContent = "Minutes required";
            valid = false;
        }

        if (!nq.value) {
            nqError.textContent = "Number of Questions  is required";
            valid = false;
        }

        startBtn.disabled = !valid;
        return valid;
    }

    // Existing listeners
    oop.addEventListener("change", handleNQRestriction);
    digitOne.addEventListener("change", handleNQRestriction);

    // CR listeners
    oop.addEventListener("change", handleCRforRows);
    digitOne.addEventListener("change", () => {
        handleCRforRows();
        updateRowsForDigits();
    });

    subsDigits.addEventListener("change", () => {
        handleCRforRows();
        updateRowsForDigits();
    })

    form.addEventListener("change", validateForm);

    form.addEventListener("submit", (e) => {
        e.preventDefault();

        if (!validateForm()) return;
        if (!navigator.onLine) {
            window.electronAPI.showMessage("No internet connection");
            return;
        }
        const selectedCategory = [...categoryInputs].find(c => c.checked)?.value;

        const payload = {
            category: selectedCategory,
            orderOfOperation: oop.value,
            buildSum: {
                rows: Number(document.getElementById("Rows").value) || 2,
                digits: oop.value === "subtraction" ? document.getElementById("subsDigits").value : Number(document.getElementById("Digits").value) || 2,
                digit2: Number(document.getElementById("Digits2").value) || 2
            },
            selectTime: parseInt(time.value),
            timePerQuestion: Math.floor((parseInt(time.value) * 60) / parseInt(nq.value)),
            numberOfQuestions: parseInt(nq.value)
        };

        const token = localStorage.getItem("authToken");
        toggleButtonSpinner(startBtn, true);
        fetch("https://api.brioq.com/user/startTest", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify(payload),
        })
            .then((res) => res.json())
            .then(data => {
                if (data.success === true) {
                    localStorage.setItem("gameData", JSON.stringify(data));
                    window.electronAPI.navigate("gamePage");
                }
            }).catch(err => {
                console.error("Error:", err);
                window.electronAPI.showMessage("Something went wrong, try again later");
            }).finally(() => {
                toggleButtonSpinner(startBtn, false);
            });
    });
});



//Replay
document.addEventListener("DOMContentLoaded", () => {
    const replay = document.getElementById("Replay");
    if (replay) {

        const token = localStorage.getItem("authToken");
        const resultData = JSON.parse(localStorage.getItem("resultData"));
        const testId = resultData?.result?.test; // extract test id safely

        const payload = { testId: String(testId) };
        replay.addEventListener("click", () => {
            toggleButtonSpinner(replay, true);
            localStorage.removeItem("gameData");
            localStorage.removeItem("resultData");
            fetch("https://api.brioq.com/user/replayTest", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify(payload),
            })
                .then((res) => res.json())
                .then(data => {
                    if (data.success === true) {
                        localStorage.setItem("gameData", JSON.stringify(data));
                        window.electronAPI.navigate("gamePage")
                    }
                })
                .catch(err => {
                    console.error("Error:", err);
                    window.electronAPI.showMessage("Something went wrong, try again later");
                }).finally(() => {
                    toggleButtonSpinner(replay, false);
                });
        })
    }

})

// Mind Rush
document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("startMindRush");
    if (!form) return;
    const bmrSelect = document.querySelector("#BMR");
    const tpqSelect = document.querySelector("#BMRTPQ");
    const startBtn = form.querySelector(".startGameButton");

    const createError = (select) => {
        const error = document.createElement("span");
        error.className = "text-danger small d-block mt-1 text-center";
        select.parentNode.appendChild(error);
        return error;
    };
    const bmrError = createError(bmrSelect);
    const tpqError = createError(tpqSelect);

    startBtn.disabled = true;
    const validateForm = () => {
        let valid = true;
        bmrError.textContent = "";
        tpqError.textContent = "";
        if (!bmrSelect.value || bmrSelect.value === "Alpha Numeric") {
            bmrError.textContent = "Please select Alpha Numeric digit option";
            valid = false;
        }
        if (!tpqSelect.value || tpqSelect.value === "Select Seconds") {
            tpqError.textContent = "Please select time per question";
            valid = false;
        }

        startBtn.disabled = !valid;
        return valid;
    }
    [bmrSelect, tpqSelect].forEach(select => {
        select.addEventListener("change", validateForm);
    });

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!validateForm()) return;
        if (!navigator.onLine) {
            window.electronAPI.showMessage("No internet connection");
            return;
        }
        const token = localStorage.getItem("authToken");
        if (!token) {
            window.electronAPI.showMessage("Authentication not found. Please Login Again");
            return;
        }
        const payload = {
            digits: bmrSelect.value,
            totalTime: tpqSelect.value,
        }
        startBtn.disabled = true;
        toggleButtonSpinner(startBtn, true);
        try {
            const resp = await fetch("https://api.brioq.com/user/startMindRush", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify(payload)
            });
            const data = await resp.json();
            if (data.success === true) {
                localStorage.setItem("gameData", JSON.stringify(data));
                window.electronAPI.navigate("mindRushGamePage")
            } else {
                window.electronAPI.showMessage(data.error || data.message);
            }
        } catch (error) {
            console.error("Error:", err);
            window.electronAPI.showMessage("Something went wrong. Try again later.");
        } finally {
            toggleButtonSpinner(startBtn, false);
            startBtn.disabled = false;
        }

    })
})


window.electronAPI.onNetworkChange((isOnline) => {
    const toastContainer =
        document.getElementById("toastContainer") ||
        (() => {
            const div = document.createElement("div");
            div.id = "toastContainer";
            div.className = "toast-container top-50 start-50 translate-middle p-3";
            document.body.appendChild(div);
            return div;
        })();

    const toast = document.createElement("div");
    toast.className = `toast align-items-center text-white border-0 ${isOnline ? "bg-success" : "bg-danger"
        }`;
    toast.setAttribute("role", "alert");
    toast.setAttribute("aria-live", "assertive");
    toast.setAttribute("aria-atomic", "true");

    toast.innerHTML = `
        <div class="d-flex">
        <div class="toast-body">
            ${isOnline ? "Internet connected " : "No internet connection "}
        </div>
        <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
        </div>
    `;

    toastContainer.appendChild(toast);

    const bsToast = new bootstrap.Toast(toast, {
        delay: isOnline ? 3000 : 5000,
    });
    bsToast.show();
});
document.addEventListener("click", (e) => {
    if (e.target.closest("[data-offline-allowed]")) {
        return;
    }
    if (!navigator.onLine) {
        e.preventDefault();
        e.stopPropagation();
        // window.electronAPI.showMessage("No Internet connection. Please Connect to Internet");
        showOtpToast("No Internet connection. Please Connect to Internet", { background: "#dc3545", position: "center", });
        return false;
    }
});


