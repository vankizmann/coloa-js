// Query strings arrive as text; the services parse and range-check the values
// so the error messages can name what is wrong. The schemas only pin down which
// parameters a route takes and that they are text.

const text = {
    type: 'string',
};

export const SizeQuery = {
    type: 'object',
    properties: {
        url: text, size: text
    },
};

export const CropQuery = {
    type: 'object',
    properties: {
        url: text, size: text, focus: text
    },
};

export const WebpQuery = {
    type: 'object',
    properties: {
        url: text, quality: text
    },
};

export const GetQuery = {
    type: 'object',
    properties: {
        url: text,
        size: {
            anyOf: [
                text,
                {
                    type: 'array', items: text,
                },
            ],
        },
        focus: text,
        detect: text,
    },
};

export const GetReply = {
    200: {
        type: 'object',
        properties: {
            tags: {
                type: 'array',
                items: {
                    type: 'object',
                    properties: {
                        label: { type: 'string' },
                        rate: { type: 'number' },
                        xpos: { type: 'number' },
                        ypos: { type: 'number' },
                        box: { type: 'array', items: { type: 'number' } },
                    },
                },
            },
            urls: {
                type: 'object', additionalProperties: text,
            },
            focus: {
                type: 'object',
                properties: {
                    x: { type: 'number' },
                    y: { type: 'number' },
                },
            },
        },
    },
};