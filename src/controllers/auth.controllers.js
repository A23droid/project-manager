import {User} from "../models/user.models.js"
import { ApiResponse } from "../utils/api-response.js"
import { ApiError } from "../utils/api-error.js"
import { asyncHandler } from "../utils/async-handler.js"
import { sendEmail, emailVerificationMailgenContent, forgotPasswordMailgenContent } from "../utils/mail.js"
import jwt from "jsonwebtoken"
import crypto from "crypto"

const generateAccessAndRefreshTokens = async (userId) => {
    try {
        const user = await User.findById(userId)
        const accessToken = user.generateAccessToken()
        const refreshToken = user.generateRefreshToken()

        // Note that we don't store accessToken in DB
        user.refreshToken = refreshToken
        await user.save({validateBeforeSave: false}); // Ctrl + S for DB
        console.log(
        "MODEL SIGN SECRET:",
        process.env.REFRESH_TOKEN_SECRET
        );

        return {accessToken, refreshToken}
    } catch (error) {
        throw new ApiError(500, "Something went wrong while generating access token")
    }
}

const registerUser = asyncHandler(async (req, res) => {
    console.log("LOOK", typeof emailVerificationMailgenContent);


    // Step 1: How to accept data from frontend?
    // Assuming the data only comes from BODY
    const {email, username, password, role} = req.body // Order doesn't matter

    // Step 2: Validate the data
    // Done in auth.routes.js

    // Step 3: Check if user already exists in DB
    const existingUser = await User.findOne({ // Alaways AWAIT sa DB is in another continent
        $or: [{username}, {email}]
    })

    // Step 3.5: If user exists, throw an error
    if (existingUser) {
        throw new ApiError(409, "User with email or username already exists", [])
    }

    // Selectively filling the minimal fields as mongoose fills the rest fields with the default values as defined in the User model, remember: schema defines what CAN exist.

    // Notice that the fields like access and refresh tokens are filled via the above function definition
    const user = await User.create({
        email,
        password,
        username, 
        isEmailVerified: false
    })

    const {unHashedToken, hashedToken, tokenExpiry} = user.generateTemporaryToken();

    user.emailVerificationToken = hashedToken;
    // console.log("EMAIL VERIFICATION TOKEN: ", emailVerificationToken);
    user.emailVerificationExpiry = tokenExpiry;

    // Ik what i'm doing, so don't waste time validating :)
    await user.save({validateBeforeSave: false})

    // Time to send the mail
    sendEmail({
        email: user?.email, // if user has an email field, then put it
        subject: "Please verify your email :)",
        mailgenContent: emailVerificationMailgenContent(user.username, `${req.protocol}://${req.get("host")}/api/v1/users/verify-email/${unHashedToken}`) // Dynamic veification url

        // The unhashed token is sent to the user via the URL.
        // When the user hits the verification endpoint, the server hashes the received token and compares it with the hashed token stored in the database.
    })

    // To send the response back

    // First let's put the user generated into a variable
    const createdUser = await User.findById(user._id).select(
        "-password -refreshToken -emailVerificationToken -emailVerificationExpiry"
    ) // The -field means include everything but the field.

    // Note that pwd shouldn't be sent + refreshToken -> session takeover risk + emailStuff -> verification bypass + expiry -> atttack timing. Rest fields are null rn OR are public-safe

    if (!createdUser) {
        throw new ApiError(500, "Something went wrong while registering a user.")
    }
    console.log("VERIFY EMAIL RAW TOKEN:", unHashedToken);

    return res
        .status(201)
        .json(
            new ApiResponse(
                200,
                {
                    user: createdUser,
                }, // data
                "User registered successfully and a verification email has been sent on your email", // message
            )
        )
})

const loginUser = asyncHandler(async(req, res) => {
    const {email, password} = req.body;
    // We allow email + password to login
    if (!email) {
        throw new ApiError(400, "Email is required")
    }

    const user = await User.findOne({email}); // DB operation

    if (!user) {
        throw new ApiError(400, "User does not exists")
    }

    const isPasswordValid = await user.isPasswordCorrect(password);

    if (!isPasswordValid) {
        throw new ApiError(400, "Invalid Credentials")
    }

    const {accessToken, refreshToken} = await generateAccessAndRefreshTokens(user._id);

     const loggedInUser = await User.findById(user._id).select(
        "-password -refreshToken -emailVerificationToken -emailVerificationExpiry"
    )

    const options = { // for cookies
        httpOnly: true, // Secure
        secure: true // Only browser can manipulate them
    }
    console.log("REFRESH SIGN SECRET:", process.env.REFRESH_TOKEN_SECRET);

    return res
        .status(200)
        .cookie("accessToken", accessToken, options)
        .cookie("refreshToken", refreshToken, options)
        .json(
            new ApiResponse(
                200,
                {
                    user: loggedInUser,
                    accessToken, refreshToken
                },
                "User Logged in scuccessfully"
            )
        )
});

const logoutUser = asyncHandler(async (req, res) => {

    // Clean the DB [Remove all traces]
    await User.findByIdAndUpdate( // Pass ID, then what to update (in set)
        req.user._id,
        {
            $set: { 
                refreshToken: "" // So now User has to login again
            }
        },
        {
            new: true // return me the updated entry
        }
    )

    // To clear the cookies
    const options = {
        httpOnly: true,
        secure: true
    }

    return res
        .status(200)
        .clearCookie("accessToken", options)
        .clearCookie("refreshToken", options)
        .json(
            new ApiResponse(200, {}, "User logged out")
        )
})

const getCurrentUser = asyncHandler(async (req, res) => {
    return res
            .status(200)
            .json(
                new ApiResponse(
                    200, 
                    req.user,
                    "Current user fetched successfully."
                )
            )
})

const verifyEmail = asyncHandler(async (req, res) => {
    const {verificationToken} = req.params;

    if (!verificationToken) {
        throw new ApiError(400, "Email verification token is missing.")
    }

    let hashedToken = crypto
                        .createHash("sha256")
                        .update(verificationToken)
                        .digest("hex")
    
    const user = await User.findOne({
        emailVerificationToken: hashedToken,
        emailVerificationExpiry: {$gt: Date.now()}
    })

    if (!user) {
        throw new ApiError(400, "Token is invalid or expired.")
    }

    user.emailVerificationToken = undefined
    user.emailVerificationToken = undefined

    user.isEmailVerified = true;
    await user.save({validateBeforeSave: false})

    return res
            .status(200)
            .json(
                new ApiResponse(
                    200, 
                    {
                        isEmailVerified: true
                        
                    },
                    "Email is verified"
                )
            )
})

const resendEmailVerification = asyncHandler(async (req, res) => {
    // Can only do if user's logged in
    const user = await User.findById(req.user?._id);

    if (!user) {
        throw new ApiError(404, "User does not exist");
    }

    // if user already is verified 
    if (user.isEmailVerified) {
        throw new ApiError(409, "User is already verified"); 
    }

    const {unHashedToken, hashedToken, tokenExpiry} = user.generateTemporaryToken();

    user.emailVerificationToken = hashedToken;
    user.emailVerificationExpiry = tokenExpiry;

    // Ik what i'm doing, so don't waste time validating :)
    await user.save({validateBeforeSave: false})

    // Time to send the mail
    sendEmail({
        email: user?.email, // if user has an email field, then put it
        subject: "Please verify your email :)",
        mailgenContent: emailVerificationMailgenContent(user.username, `${req.protocol}://${req.get("host")}/api/v1/users/verify-email/${unHashedToken}`) // Dynamic veification url

    })
    
    console.log("VERIFY EMAIL RAW TOKEN:", unHashedToken);

    return res
            .status(200)
            .json(
                new ApiResponse(
                    200,
                    {},
                    "Mail has been sent to your email id"
                )
            )
})

const refreshAccessToken = asyncHandler(async (req, res) => {
    // What this method does: Refresh "Access Token" (if expired) if your refresh token is valid
    const incomingRefreshToken = req.cookies.refreshToken || req.body.refreshToken;

    if (!incomingRefreshToken) {
        throw new ApiError(401, "Unauthorized access")
    }

    try {
        

        const decodedToken = jwt.verify(incomingRefreshToken, process.env.REFRESH_TOKEN_SECRET)

        console.log("LOOK: ", jwt.decode(incomingRefreshToken));
        console.log("REFRESH VERIFY SECRET:", process.env.REFRESH_TOKEN_SECRET);


        const user = await User.findById(decodedToken?._id);
        console.log("COOKIE REFRESH TOKEN:", req.cookies?.refreshToken);
        console.log("DB REFRESH TOKEN:", user?.refreshToken);

        if (!user) {
            throw new ApiError(401, "Invalid refresh token")
        }
        
        if (incomingRefreshToken != user?.refreshToken) {
            throw new ApiError(401, "Refresh token is expired")
        }

        const options = {
            httpOnly: true,
            secure: true
        }

        const {accessToken, refreshToken: newRefreshToken} = await generateAccessAndRefreshTokens(user._id)

        // update the refresh token in db
        user.refreshToken = newRefreshToken

        await user.save({validateBeforeSave: false})

        return res
                .status(200)
                .cookie("accessToken", accessToken, options)
                .cookie("refreshToken", newRefreshToken, options)
                .json(
                    new ApiResponse(
                        200,
                        {accessToken, refreshToken: newRefreshToken},
                        "Access Token refreshed succcessfully"
                    )
                )

    } catch (error) {
        console.error(error);
        throw new ApiError(401, "Refresh token is invalid")
    }
})

const forgotPassword = asyncHandler(async (req, res) => {
    const {email} = req.body

    // Search the email in db
    const user = await User.findOne({email});

    if (!user) {
        throw new ApiError(404, "User does not exist")
    }

    const {unHashedToken, hashedToken, tokenExpiry} = user.generateTemporaryToken()

    user.forgotPasswordToken = hashedToken;
    user.forgotPasswordExpiry = tokenExpiry;

    await user.save({validateBeforeSave: false})

    await sendEmail({
         email: user?.email, // if user has an email field, then put it
        subject: "Password Reset Request",
        mailgenContent: forgotPasswordMailgenContent(user.username, `${process.env.FORGOT_PASSWORD_REDIRECT_URL}/${unHashedToken}`) 
    })
    console.log("FORGOT PASS TOKEN: ", unHashedToken);
    
    return res
            .status(200)
            .json(
                new ApiResponse(
                    200,
                    {},
                    "Password reset mail has been sent on your mail id"
                )
            )
})

// The key difference b/w change and reset pwd is that you are logged in while changing but logged out while resetting

const resetForgotPassword = asyncHandler(async(req, res) => {
    const {resetToken} = req.params; // this is the unhashedToken
    const {newPassword} = req.body

    let hashedToken = crypto
                        .createHash("sha256")
                        .update(resetToken)
                        .digest("hex")

    const user = await User.findOne({
        forgotPasswordToken: hashedToken,
        forgotPasswordExpiry: {$gt: Date.now()}
    })

    if (!user) {
        throw new ApiError(489, "Token is invalid or expired")
    }

    // Their roles are over now, so back to undefined
    user.forgotPasswordExpiry = undefined
    user.forgotPasswordToken = undefined

    user.password = newPassword
    // Our hook already hashes the password before save so need to worry about that
    await user.save({validateBeforeSave: false});

    return res
            .status(200)
            .json(
                new ApiResponse(
                    200, 
                    {},
                    "Password reset successfully"
                )
            )
})

const changeCurrentPassword = asyncHandler(async (req, res) => {
    const {oldPassword, newPassword} = req.body

    const user = await User.findById(req.user?._id);
    const isPasswordValid = await user.isPasswordCorrect(oldPassword)

    if (!isPasswordValid) {
        throw new ApiError(400, "Invalid old password")
    }

    user.password = newPassword
    await user.save({validateBeforeSave: false})
    // Our prehook already hashes the password before save so need to worry about that

    return res  
            .status(200)
            .json(
                new ApiResponse(
                    200,
                    {},
                    "Password changed successfully"
                )
            )
})

// const getCurrentUser = asyncHandler(async (req, res) => {})

export {
    registerUser, 
    loginUser, 
    logoutUser, 
    getCurrentUser, 
    verifyEmail, 
    resendEmailVerification,
    refreshAccessToken,
    forgotPassword,
    resetForgotPassword,
    changeCurrentPassword
}