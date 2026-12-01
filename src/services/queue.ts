import { fail } from "#src/services/errors.ts";

/**
 * Runs CPU-heavy jobs with a fixed number of slots. Jobs beyond the slots wait in
 * order of arrival; beyond the waiting limit the queue refuses with 503, so a load
 * balancer can send the request elsewhere instead of letting everyone slow down.
 * Heavy jobs (large images) may use only one slot at a time, so a burst of them
 * never blocks the small ones.
 */
export class Queue
{
    /**
     * @type {any}
     */
    options : any;

    /**
     * @type {number}
     */
    running : number = 0;

    /**
     * @type {number}
     */
    runningHeavy : number = 0;

    /**
     * @type {any[]}
     */
    waiting : any[] = [];

    constructor(options : any)
    {
        this.options = options;
    }

    /**
     * @param {Function} job
     * @param {boolean} heavy
     * @return {Promise<any>}
     */
    run(job : any, heavy : boolean = false) : Promise<any>
    {
        if ( this.waiting.length >= this.options.waiting ) {
            throw fail(503, 'The server is busy, try again in a few seconds', {
                'retry-after': '2',
            });
        }

        return new Promise((resolve, reject) => {

            this.waiting.push({
                job, heavy, resolve, reject,
            });

            this.next();
        });
    }

    /**
     * @return {any}
     */
    stats() : any
    {
        return {
            running: this.running, waiting: this.waiting.length
        };
    }

    /**
     * Resolves once nothing runs and nothing waits, for a graceful shutdown.
     *
     * @return {Promise<void>}
     */
    async drain() : Promise<void>
    {
        while ( this.running > 0 || this.waiting.length > 0 ) {
            await new Promise((resolve) => setTimeout(resolve, 20));
        }
    }

    next() : void
    {
        while ( this.running < this.options.workers ) {

            let index = this.waiting.findIndex((entry : any) => {
                return ! entry.heavy || this.runningHeavy === 0;
            });

            if ( index === -1 ) {
                return;
            }

            this.start(this.waiting.splice(index, 1)[0]);
        }
    }

    start(entry : any) : void
    {
        this.running += 1;

        if ( entry.heavy ) {
            this.runningHeavy += 1;
        }

        let done = () => {

            this.running -= 1;

            if ( entry.heavy ) {
                this.runningHeavy -= 1;
            }

            this.next();
        };

        Promise.resolve().then(entry.job).then((value : any) => {
            done();
            entry.resolve(value);
        }, (error : any) => {
            done();
            entry.reject(error);
        });
    }
}