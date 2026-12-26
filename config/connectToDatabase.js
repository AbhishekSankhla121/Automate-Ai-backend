import mongoose from "mongoose";

export const ConnectDb = async (dbUri) => {
    try {
        const { connection } = await mongoose.connect(dbUri);

        console.log(
            `Database connected successfully: ${connection.host}`
        );

        return connection;

    } catch (error) {
        console.error("Error connecting to DB:", error.message);

        throw error; // Important: propagate the error
    }
};