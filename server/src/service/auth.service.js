import { createUser, findUserByEmail } from "../dao/user.dao.js";
import { signToken } from "../utils/helper.js";

export const registerUser = async (name, email, password) => {
    const newUser = await createUser(name, email, password);
    return signToken({ id: newUser._id, email: newUser.email });
};

export const loginUser = async (email, password) => {
    const user = await findUserByEmail({email: email});
    if (!user || user.password !== password) {
        throw new Error('Invalid email or password');
    }
    return signToken({ id: user._id, email: user.email });
};
