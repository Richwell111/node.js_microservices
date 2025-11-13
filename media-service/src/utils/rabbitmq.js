import amqp from "amqplib";
import logger from "./logger.js";

let connection = null;
let channel = null;

const EXCHANGE_NAME = "facebook_events";

// ✅ Correct export syntax
export async function connectToRabbitMQ() {
  try {
    connection = await amqp.connect(process.env.RABBITMQ_URL);
    channel = await connection.createChannel();

    // Create exchange (topic = routingKey based)
    await channel.assertExchange(EXCHANGE_NAME, "topic", { durable: false });

    logger.info("🐰 Connected to RabbitMQ");
    return channel;
  } catch (err) {
    logger.error("❌ Error connecting to RabbitMQ", err);
  }
}

// ✅ Publish event
export async function publishEvent(routingKey, message) {
  if (!channel) {
    await connectToRabbitMQ();
  }

  channel.publish(
    EXCHANGE_NAME,
    routingKey,
    Buffer.from(JSON.stringify(message))
  );

  logger.info(`📢 Event published → ${routingKey}`, message);
}

// ✅ Consume event
export async function consumeEvent(routingKey, callback) {
  if (!channel) {
    await connectToRabbitMQ();
  }

  const queue = await channel.assertQueue("", { exclusive: true });

  await channel.bindQueue(queue.queue, EXCHANGE_NAME, routingKey);

  logger.info(`✅ Subscribed to event → ${routingKey}`);

  channel.consume(queue.queue, (msg) => {
    if (msg !== null) {
      const data = JSON.parse(msg.content.toString());
      callback(data);
      channel.ack(msg);
    }
  });
}
