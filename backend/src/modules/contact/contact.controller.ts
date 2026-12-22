import { Request, Response, NextFunction } from 'express';
import { ContactMessage } from './contact.model';

export const submitContactMessage = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, email, message } = req.body;

    const contact = await ContactMessage.create({
      name,
      email,
      message,
      user: req.user?.id || undefined,
    });

    res.status(201).json({
      status: 'success',
      message: 'Your message has been received. We will respond within 2 hours.',
      data: { id: contact._id },
    });
  } catch (error) {
    next(error);
  }
};

export const getAllMessages = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const filter: any = {};
    if (status) filter.status = status;

    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);

    const [messages, total] = await Promise.all([
      ContactMessage.find(filter)
        .sort('-createdAt')
        .skip(skip)
        .limit(parseInt(limit as string))
        .populate('user', 'firstName lastName email'),
      ContactMessage.countDocuments(filter),
    ]);

    res.status(200).json({
      status: 'success',
      results: messages.length,
      total,
      data: { messages },
    });
  } catch (error) {
    next(error);
  }
};
