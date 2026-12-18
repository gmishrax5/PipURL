import { nanoid } from 'nanoid';

// Keep code generation behind a helper so services can choose the code length.
export const generateNanoId = (length) => {
    return nanoid(length);
}
