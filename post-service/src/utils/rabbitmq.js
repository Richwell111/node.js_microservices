import amqp from "amqplib";
import logger from "./logger.js";



let connection =null
let channel =null

const EXCHANGE_NAME = 'facebook_events'
export const connectToRabbitMQ=async()=> {
    try {
        connection = await amqp.connect(process.env.RABBIT_URL)
        channel = await connection.createChannel()

        await channel.assertExchange(EXCHANGE_NAME,'topic',{durable:false})
        logger.info("Connected to rabbit mq")
        return channel
    } catch (error) {
        logger.error(`Error connecting to rabbit mq ${error}`)
        
    }

    
}

export const publishEvent=async(routingKey, message)=> {
  if (!channel) {
    await connectToRabbitMQ();
  }

  // Converts the message to a buffer and publishes to the exchange
  channel.publish(
    EXCHANGE_NAME, // exchange name (ex: facebook_events)
    routingKey, // event type (ex: "post.deleted")
    Buffer.from(JSON.stringify(message)) // convert to binary data
  );

  logger.info(`📢 Event published → ${routingKey}`, message);
}

