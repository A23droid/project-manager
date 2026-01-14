import { Router } from "express";
import {changeCurrentPassword, forgotPassword, getCurrentUser, loginUser, logoutUser, refreshAccessToken, registerUser, resendEmailVerification, resetForgotPassword, verifyEmail} from "../controllers/auth.controllers.js" // Don't forget the .js
import {validate} from "../middlewares/validator.middlewares.js"
import {userRegisterValidator, userLoginValidator, userChangeCurrentPasswordValidator, userForgotPasswordValidator, userResetForgotPasswordValidator} from "../validators/index.js"
import {verifyJWT} from "../middlewares/auth.middleware.js"

const router = Router();
// You have requests in POST, in GET you just read/verify

//unsecured route   
// give the validator, feed it to middleware, and then post if all good 
router
    .route("/register")
    .post(userRegisterValidator(), validate, registerUser); // Run the validator, give middleware as reference

router
    .route("/login")
    .post(userLoginValidator(), validate, loginUser); 

router
    .route("/verify-email/:verificationToken")
    .get(verifyEmail); // here the verificationToken will be readen by verifyEmail controller

router
    .route("/refresh-token")
    .post(refreshAccessToken);

router
    .route("/forgot-password")
    .post(userForgotPasswordValidator(), validate, forgotPassword);

router
    .route("/reset-password/:resetToken")
    .post(userResetForgotPasswordValidator(), validate, resetForgotPassword);


// Secured routes [You have to be loggedIn to access these]
router
    .route("/logout")
    .post(verifyJWT, logoutUser);

router
    .route("/current-user")
    .post(verifyJWT, getCurrentUser);

router
    .route("/change-password")
    .post(verifyJWT, userChangeCurrentPasswordValidator(), validate, changeCurrentPassword);

router
    .route("/resend-email-verification")
    .post(verifyJWT, resendEmailVerification)

export default router;