
        // Central Express error middleware: return known application errors with
        // their status and keep unexpected failures behind a generic 500 response.
        export const errorHandler = (err, req, res, next) => {
            if (err instanceof AppError) {
                return res.status(err.statusCode).json({ 
                    success: false,
                    error: err.message 
                
                });
            }
            
            
            
            console.error(err);
            return res.status(500).json({ 
                success: false,
                error: 'An unexpected error occurred.' 
            });
        };




        // Base class for errors that carry an HTTP status intended for clients.
        export class AppError extends Error {
            statusCode;
            isOperational;

            constructor(
                message= 'An error occurred', 
                statusCode= 500, 
                isOperational= true
            ) {
                super(message);
                this.statusCode = statusCode;
                this.isOperational = isOperational;
                Error.captureStackTrace(this, this.constructor);
            }
        }

        // Common HTTP error types let services signal intent to the error handler.
        export class NotFoundError extends AppError {
            constructor(message= 'Resource not found') {
                super(message, 404);
            }
        }



                export class ConflictError extends AppError {
            constructor(message= 'Resource not found') {
                super(message, 409);
            }
        }


        export class BadRequestError extends AppError {
            constructor(message= 'Resource not found') {
                super(message, 400);
            }
        }
        
        

        export class UnauthorizedError extends AppError {
            constructor(message= 'Resource not found') {
                super(message, 401);
            }
        }
