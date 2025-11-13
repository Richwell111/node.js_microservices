// src/utils/rabbitmq.js
import amqp from "amqplib"; // 🐇 RabbitMQ client library
import logger from "./logger.js";

let connection = null;
let channel = null;

// Define the exchange name (acts as a router for events)
const EXCHANGE_NAME = "facebook_events";

/**
 * 🚀 Establish connection and create a channel to RabbitMQ
 */
export const connectToRabbitMQ = async () => {
  try {
    // 1️⃣ Connect to the RabbitMQ server using the environment variable
    connection = await amqp.connect(process.env.RABBITMQ_URL);

    // 2️⃣ Create a communication channel within the connection
    channel = await connection.createChannel();

    // 3️⃣ Make sure our exchange exists (type: topic allows routing patterns)
    await channel.assertExchange(EXCHANGE_NAME, "topic", { durable: false });

    logger.info("✅ Connected to RabbitMQ and exchange initialized");
    return channel;
  } catch (error) {
    logger.error("❌ Error connecting to RabbitMQ", error);
    throw error;
  }
};

/**
 * 🎧 Consume (listen to) events from RabbitMQ
 * @param {string} routingKey - e.g. "post.deleted"
 * @param {Function} callback - Function to execute when event is received
 */
export const consumeEvent = async (routingKey, callback) => {
  if (!channel) {
    await connectToRabbitMQ();
  }

  // 1️⃣ Create a temporary, exclusive queue for this service instance
  const q = await channel.assertQueue("", { exclusive: true });

  // 2️⃣ Bind this queue to our exchange with the given routing key
  await channel.bindQueue(q.queue, EXCHANGE_NAME, routingKey);

  // 3️⃣ Start listening for messages
  channel.consume(q.queue, (msg) => {
    if (msg) {
      try {
        const content = JSON.parse(msg.content.toString()); // Buffer → JSON
        callback(content); // Run the provided event handler
        channel.ack(msg); // Acknowledge the message (mark as processed)
      } catch (error) {
        logger.error("❌ Error handling consumed message:", error);
      }
    }
  });

  logger.info(`🎯 Subscribed to RabbitMQ event: ${routingKey}`);
};
