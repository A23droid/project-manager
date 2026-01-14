import mongoose, {Schema} from "mongoose";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import crypto from "crypto";

const userSchema = new Schema(
    {
    avatar: {
        type: {
            url: String,
            localPath: String // localStorage address
        },
        default: {
            url: 'https://placehold.co/200x200',
            localPath: ''
        }
        },
        username: {
            type: String,
            required: true,
            unique: true,
            lowercase: true, // all usernames will be stored in lowercases
            trim: true, 
            index: true, // indexing for easy searching 
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },
        fullName: {
            type: String,
            required: true,
            trim: true,
            default: "Anonymous User"
        },
        password: {
            type: String, 
            required: [true, "Password is required!"] // error handling
        },
        isEmailVerified: {
            type: Boolean,
            default: false
        }, 
        refreshToken: {
            type: String
        },
        forgotPasswordToken: {
            type: String
        },
        forgotPasswordExpiry: {
            type: Date
        },
        emailVerificationToken: {
            type: String
        },
        emailVerificationExpiry: {
            type: Date
        }
    }, {
        timestamps: true // Allows createdAt and updatedAt
    }
);

// Write methods just before exporting 

// prehook for hashing pwd
userSchema.pre("save", async function() {
    if (!this.isModified("password")) return;

    // Following code will run whenever save is done, but it may hash the pwd a lot of times, hence it should execute iff the pwd is modified
    this.password = await bcrypt.hash(this.password, 10); // what to hash, rounds of hashing 
})

userSchema.methods.isPasswordCorrect = async function(password) {
    return await bcrypt.compare(password, this.password);
}

// Task1: Generate an access token => Event wristband
userSchema.methods.generateAccessToken = function() {
    return jwt.sign(
        // Payload
        {
            _id: this._id,
            email : this.email,
            username: this.username
        },
        // Secret
        process.env.ACCESS_TOKEN_SECRET, 
        {
            expiresIn: process.env.ACCESS_TOKEN_EXPIRY
        }
    )
}

// Task2: Generate an refresh token => ID card
userSchema.methods.generateRefreshToken = function() {
    return jwt.sign(
        // Payload
        {
            _id: this._id // Generally refresh token doesn't carry much info
        },

        // Secret Token
        process.env.REFRESH_TOKEN_SECRET,

        // Expiry
        {
            expiresIn:  process.env.REFRESH_TOKEN_EXPIRY
        }
    )
}

// Task3: Generate temporary tokens
userSchema.methods.generateTemporaryToken = function() {
    const unHashedToken = crypto.randomBytes(20).toString("hex") // Crypto gives hex and toString expects WHAT to convert to String

    const hashedToken = crypto
    .createHash("sha256")
    .update(unHashedToken)
    .digest("hex");

    const tokenExpiry = Date.now() + (20 * 60 * 1000) // 20 mins

    return {unHashedToken, hashedToken, tokenExpiry}
}

export const User = mongoose.model("User", userSchema);