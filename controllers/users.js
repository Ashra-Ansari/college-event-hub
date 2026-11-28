const Users = require("../models/User.js");
const Student = require("../models/student.js");

const crypto = require("crypto");
const transporter = require("../utils/mailer.js");


module.exports.renderSignupForm = (req, res) => {
  res.render("users/signup.ejs", { isAuthPage: true });
};

module.exports.signup = async (req, res) => {
  try {
    let { username, email, password, studentId } = req.body;
    studentId = studentId.trim();
    email = email.trim().toLowerCase();

    // 1. Is this person in the college's student list?
    const student = await Student.findOne({ studentId, email });
    if (!student) {
      req.flash("error", "You are not an authorized student.");
      return res.redirect("/users/signup");
    }

    // 2. Already registered?
    const alreadyRegistered = await Users.findOne({ studentId });
    if (alreadyRegistered) {
      req.flash("error", "This student has already registered.");
      return res.redirect("/users/signup");
    }

    // 3. Create OTP; role comes from the student record, not from the form
    const otp = crypto.randomInt(100000, 1000000);
    const otpExpires = Date.now() + 5 * 60 * 1000; // 5 mins

    const newUser = new Users({
      username,
      email,
      studentId,
      role: student.role,
      otp,
      otpExpires,
    });
    await Users.register(newUser, password);

    // 4. Email the OTP
    await transporter.sendMail({
      from: process.env.SMTP_USER,
      to: email,
      subject: "Your EventHub verification code",
      text: `Your OTP is ${otp}. It is valid for 5 minutes.`,
    });

    req.flash("success", "We sent an OTP to your email.");
    res.redirect(`/users/verify-otp?email=${encodeURIComponent(email)}`);
  } catch (e) {
    req.flash("error", e.message);
    res.redirect("/users/signup");
  }
};


module.exports.renderVerifyOtp = (req, res) => {
  const { email } = req.query;
  res.render('users/verifyOtp.ejs', {isAuthPage: true, email})
}

module.exports.verifyOtp = async (req, res) => {
  const { email, otp } = req.body;
  const backUrl = `/users/verify-otp?email=${encodeURIComponent(email)}`;

  const user = await Users.findOne({ email: email.trim().toLowerCase() });

  if (!user) {
    req.flash("error", "Account not found. Please sign up.");
    return res.redirect("/users/signup");
  }
  if (user.isVerified) {
    req.flash("success", "Already verified. Please log in.");
    return res.redirect("/users/login");
  }
  if (user.otpExpires < Date.now()) {
    req.flash("error", "OTP expired.");
    return res.redirect(backUrl);
  }
  if (user.otp !== Number(otp)) {
    req.flash("error", "Wrong OTP. Try again.");
    return res.redirect(backUrl);
  }

  // OTP is correct
  user.isVerified = true;
  user.otp = undefined;
  user.otpExpires = undefined;
  await user.save();

  req.login(user, (err) => {
    if (err) {
      req.flash("error", "Verified, but login failed. Please log in.");
      return res.redirect("/users/login");
    }
    req.flash("success", "Email verified. Welcome to EventHub!");
    res.redirect("/events");
  });
};


module.exports.resendOtp = async (req, res) => {
  const { email } = req.body;
  const backUrl = `/users/verify-otp?email=${encodeURIComponent(email)}`;

  const user = await Users.findOne({ email: email.trim().toLowerCase() });

  if (!user || user.isVerified) {
    req.flash("error", "Nothing to verify for this email.");
    return res.redirect("/users/login");
  }

  user.otp = crypto.randomInt(100000, 1000000);
  user.otpExpires = Date.now() + 5 * 60 * 1000;
  await user.save();

  await transporter.sendMail({
    from: process.env.SMTP_USER,
    to: user.email,
    subject: "Your new EventHub verification code",
    text: `Your new OTP is ${user.otp}. It is valid for 5 minutes.`,
  });

  req.flash("success", "A new OTP has been sent to your email.");
  res.redirect(backUrl);
};

module.exports.renderLoginForm = (req, res) => {
  res.render("users/login.ejs", { isAuthPage: true });
};

module.exports.login = async (req, res, next) => {
  if (!req.user.isVerified) {
    const email = req.user.email;
    return req.logout((err) => {
      if (err) return next(err);
      req.flash("error", "Please verify your email first.");
      res.redirect(`/users/verify-otp?email=${encodeURIComponent(email)}`);
    });
  }

  req.flash("success", "Logged in successfully!");
  let redirectUrl = res.locals.redirectUrl || "/events";
  res.redirect(redirectUrl);
};



module.exports.logout = (req, res, next) => {
  req.logout((err) => {
    if (err) {
      return next(err);
    }
    req.flash("success", "Logged out successfully!");
    res.redirect("/");
  });
};

module.exports.renderRules = (req, res) => {
  res.render("users/rules.ejs");
};

module.exports.renderFAQ = (req, res) => {
  res.render("users/faq.ejs");
};
