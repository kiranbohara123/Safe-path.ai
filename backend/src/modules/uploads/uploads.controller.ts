import { Request, Response, NextFunction } from 'express';
import { AppError } from '../../core/errors/AppError';
import { StatusCodes } from 'http-status-codes';

/**
 * Controller for handling file uploads
 */
export const uploadImage = (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.file) {
      throw new AppError('No file provided for upload', StatusCodes.BAD_REQUEST);
    }
    
    // Cloudinary returns the uploaded file details in req.file.path
    res.status(StatusCodes.OK).json({
      success: true,
      data: {
        url: req.file.path,
        filename: req.file.filename,
      },
      message: 'Image uploaded successfully'
    });
  } catch (error) {
    next(error);
  }
};
