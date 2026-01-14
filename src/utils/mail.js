import { text } from "express";
import Mailgen from "mailgen";
import nodemailer from "nodemailer"

// option keys = ["email", "subject", "mailgenContent"]
const sendEmail = async (options) => {
    // Sending emails will always be ASYNC

    const mailGenerator = new Mailgen({
        theme: "salted",
        product: {
            name: "PMS",
            link: "https://www.aditya-pillai.vercel.app"
        }
    })

    const emailTextual = mailGenerator.generatePlaintext(options.mailgenContent);

    const emailHtml = mailGenerator.generate(options.mailgenContent);

    // To send email:
    const transporter = nodemailer.createTransport({
        host: process.env.MAILTRAP_SMTP_HOST,
        port: process.env.MAILTRAP_SMTP_PORT,
        auth: {
            user: process.env.MAILTRAP_SMTP_USER,
            pass: process.env.MAILTRAP_SMTP_PASS
        }
    })

    const mail = {
        from: "mail.pms@example.com",
        to: options.email,
        subject: options.subject,
        text: emailTextual,
        html: emailHtml // we give both text and html as some browsers may not support html and no-text increases spam score.
    }

    try {
        await transporter.sendMail(mail)
    } catch (error) {
        console.error("Email service failed");
        console.error("Error: ", error)
    }
}

const emailVerificationMailgenContent = (username, verificaionUrl) => {
    return {
        body: {
            name: username,
            intro: "Welcome to PMS",
            action: {
                instructions: "To verify your email account, kindly click on the following button",
                button: {
                    color: "#22BC66",
                    text: "Verify your email",
                    link: verificaionUrl
                }
            },
            outro: "Need help? Reply to this email and we'd love to help!"
        }
    }
}

const forgotPasswordMailgenContent = (username, passwordResetUrl) => {
    return {
        body: {
            name: username,
            intro: "We got a request to reset the password of your account.",
            action: {
                instructions: "To reset your password, kindly click on the following button",
                button: {
                    color: "#22BC66",
                    text: "Reset password",
                    link: passwordResetUrl
                }
            },
            outro: "Need help? Reply to this email and we'd love to help!"
        }
    }
}

export {
    emailVerificationMailgenContent,
    forgotPasswordMailgenContent,
    sendEmail
}