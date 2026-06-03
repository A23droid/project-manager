import { body } from "express-validator";
import { AvailableUserRoles } from "../utils/constants";

const userRegisterValidator = () => {
    return [
        body("email")
            .trim()
            .notEmpty()
            .withMessage("Email is required") // Meesage if the just above validator/condition is violated
            .isEmail()
            .withMessage("Email is invalid"),

        body("username")
            .trim()
            .notEmpty()
            .withMessage("Username is required")
            .isLength({min: 3})
            .withMessage("Username must be 3 characters long"),

        body("password")
            .trim()
            .notEmpty()
            .withMessage("Password required")
            .isLength({min: 6})
            .withMessage("Password must be atleast 6 characters long"),
        
        body("fullName").optional().trim()
    ]
}

const userLoginValidator = () => {
    return [
        body("email")
        .isEmail()
        .withMessage("Email is invalid"),

        body("password")
        .notEmpty()
        .withMessage("Password is required")
    ]
}

const userChangeCurrentPasswordValidator = () => {
    return [
        body("oldPassword")
        .notEmpty()
        .withMessage("Old password is required"),
        
        body("newPassword")
        .notEmpty()
        .withMessage("New password is required"),

    ]
}

const userForgotPasswordValidator = () => {
    return [
        body("email")    
        .notEmpty()
        .withMessage("Email is required")
        .isEmail()
        .withMessage("Email is invalid"),
    ]
}

const userResetForgotPasswordValidator = () => {
    return [
        body("newPassword")
        .notEmpty()
        .withMessage("Password is required"),
    ]
}

const createProjectValidator = () => {
    return [
        body("name")
            .notEmpty()
            .withMessage("Name is required"),

        body("description")
            .optional(),

    ]
}

const addMemberToProjectValidator = () => {
    return [
        body("email")
            .trim()
            .notEmpty()
            .withMessage("Email is required")
            .isEmail()
            .withMessage("Email is invalid"),

        body("role")
            .notEmpty()
            .withMessage("Role is required")
            .isIn(AvailableUserRoles)
            .withMessage("Invalid role")
    ]
}

export {
    userRegisterValidator, 
    userLoginValidator,
    userChangeCurrentPasswordValidator,
    userForgotPasswordValidator,
    userResetForgotPasswordValidator,
    createProjectValidator,
    addMemberToProjectValidator,
}