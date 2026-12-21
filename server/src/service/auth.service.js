import { createUser, findUserByEmail } from "../dao/user.dao.js";
import { UnauthorizedError } from "../utils/errorHandler.js";
import { signToken } from "../utils/helper.js";

export const registerUser = async (name, email, password) => {
    const newUser = await createUser(name, email, password);
    return signToken({ id: newUser._id });
};

export const loginUser = async (email, password) => {
    const user = await findUserByEmail(email);
    if (!user || !(await user.comparePassword(password))) {
        throw new UnauthorizedError("Invalid credentials.");
    }
    return signToken({ id: user._id });
};
