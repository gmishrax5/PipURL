import { createUser, findUserByEmail } from "../dao/user.dao.js";
import { signToken } from "../utils/helper.js";

export const registerUser = async (name, email, password) => {
    const newUser = await createUser(name, email, password);
    return signToken({ id: newUser._id, email: newUser.email });
};

export const loginUser = async (email, password) => {
    const user = await findUserByEmail(email);
    if (!user || !(await user.comparePassword(password))) {
        throw new Error('Invalid Credentials');
    }
    const token = await signToken({ id: user._id });
    return token;
};
