import { useState } from 'react'
import FormField from './FormField.jsx'

const MAX_BCRYPT_BYTES = 72
const textEncoder = new TextEncoder()

// Reusable registration form UI that collects name, email, and password,
// validates rules matching the backend schema, and calls onSubmit.
function RegisterForm({ onSubmit, onSwitchToLogin }) {
    const [name, setName] = useState('')
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    // Handle form submission: validate fields, call onSubmit, and show errors if signup fails
    async function handleSubmit(event) {
        event.preventDefault()
        setError('')

        const trimmedName = name.trim()
        const trimmedEmail = email.trim()

        if (!trimmedName || !trimmedEmail || !password) {
            setError('Name, email, and password are required.')
            return
        }

        if (trimmedName.length < 2) {
            setError('Name must be at least 2 characters.')
            return
        }

        if (password.length < 8) {
            setError('Password must be at least 8 characters.')
            return
        }

        // Match the backend's 72 UTF-8 byte bcrypt limit so passwords aren't truncated
        if (textEncoder.encode(password).length > MAX_BCRYPT_BYTES) {
            setError('Password must be at most 72 bytes long.')
            return
        }

        if (!onSubmit) return

        setLoading(true)
        try {
            await onSubmit({ name: trimmedName, email: trimmedEmail, password })
        } catch (submitError) {
            setError(submitError?.message || 'Could not create account. Please try again.')
        } finally {
            setLoading(false)
        }
    }

    return (
        <section className="w-full max-w-md rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
            <h2 className="text-center text-2xl font-bold text-gray-900">Create account</h2>
            <p className="mt-1 text-center text-sm text-gray-500">Sign up for a PipURL account</p>

            <form className="mt-6 flex flex-col gap-4" onSubmit={handleSubmit}>
                <FormField
                    id="register-name"
                    label="Name"
                    type="text"
                    autoComplete="name"
                    placeholder="Your name"
                    value={name}
                    onChange={(event) => {
                        setName(event.target.value)
                        if (error) setError('')
                    }}
                    disabled={loading}
                    required
                />

                <FormField
                    id="register-email"
                    label="Email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(event) => {
                        setEmail(event.target.value)
                        if (error) setError('')
                    }}
                    disabled={loading}
                    required
                />

                <FormField
                    id="register-password"
                    label="Password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    value={password}
                    onChange={(event) => {
                        setPassword(event.target.value)
                        if (error) setError('')
                    }}
                    disabled={loading}
                    required
                />

                {error && (
                    <p className="text-sm text-red-600" role="alert">
                        {error}
                    </p>
                )}

                <button
                    className="cursor-pointer rounded-md bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                    type="submit"
                    disabled={loading || !name.trim() || !email.trim() || !password}
                >
                    {loading ? 'Creating account...' : 'Register'}
                </button>
            </form>

            {/* Switch link for users who already have an account */}
            <p className="mt-4 text-center text-sm text-gray-600">
                Already have an account?{' '}
                <button
                    type="button"
                    onClick={onSwitchToLogin}
                    className="cursor-pointer font-medium text-blue-600 hover:text-blue-700 hover:underline"
                >
                    Log in
                </button>
            </p>
        </section>
    )
}

export default RegisterForm

