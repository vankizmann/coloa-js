/**
 * An error that carries the HTTP status it should answer with. Services throw it
 * so routes need no knowledge of what went wrong where.
 */
export class HttpError extends Error
{
    /**
     * @type {number}
     */
    statusCode : number;

    /**
     * @type {any}
     */
    headers : any;

    constructor(statusCode : number, message : string, headers : any = {})
    {
        super(message);

        [this.statusCode, this.headers] = [
            statusCode, headers
        ];
    }
}

export const fail = (statusCode : number, message : string, headers : any = {}) => {
    return new HttpError(statusCode, message, headers);
};