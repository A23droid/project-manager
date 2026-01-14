import {ApiResponse} from "./../utils/api-response.js"
import {asyncHandler} from "./../utils/async-handler.js"

// Repetitive way of writing try-catch
// const healthCheck = async (req, res) => {
//     try {
//         const user = await getUserFromDB()
//         res.status(200).json(
//             new ApiResponse(200, {message: "Server is running successfully"})
//         )
//     } catch (error) {
//         next(err)
//     }
// }


const healthCheck = asyncHandler(async (req, res) => {
    res
        .status(200)
        .json(
        new ApiResponse(200, {message: "Server is running successfully"})
    )
})
export default healthCheck