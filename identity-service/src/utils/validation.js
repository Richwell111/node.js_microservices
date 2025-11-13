import Joi from "joi";

// Registration validation
export const validateRegistration = (data) => {
  const schema = Joi.object({
    username: Joi.string().min(3).max(50).required().messages({
      "string.empty": "Username is required",
      "string.min": "Username should be at least 3 characters",
      "string.max": "Username should not exceed 50 characters",
    }),
    email: Joi.string().email().required().messages({
      "string.empty": "Email is required",
      "string.email": "Please enter a valid email",
    }),
    password: Joi.string().min(6).required().messages({
      "string.empty": "Password is required",
      "string.min": "Password should be at least 6 characters",
    }),
  });

  return schema.validate(data, { abortEarly: false });
};

//Login validation
export const validateLogin = (data) => {
  const schema = Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().min(6).required(),
  });

  return schema.validate(data);
};
