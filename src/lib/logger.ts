import winston from "winston";

// JSON.stringify turns an Error into "{}" (its message and stack aren't enumerable),
// and throws on BigInt. This keeps both readable in the log line.
const replacer = (_key: string, value: unknown) => {
    if (value instanceof Error) return { name: value.name, message: value.message, stack: value.stack };
    if (typeof value === "bigint") return value.toString();
    return value;
};

const logger = winston.createLogger({
    level: process.env.LOG_LEVEL ?? "info",
    format: winston.format.combine(
        winston.format.errors({ stack: true }),
        winston.format.timestamp(),
        winston.format.printf(({ timestamp, level, message, stack, ...meta }) => {
            const extra = Object.keys(meta).length ? ` ${JSON.stringify(meta, replacer)}` : "";
            return `${timestamp} [${level.toUpperCase()}]: ${message}${extra}${stack ? `\n${stack}` : ""}`;
        })
    ),
    transports: [
        new winston.transports.Console(),
        new winston.transports.File({ filename: "logs/error.log", level: "error" }),
        new winston.transports.File({ filename: "logs/combined.log" }),
    ],
});

export default logger;
