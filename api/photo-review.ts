export const maxDuration=300;
import type {VercelRequest,VercelResponse} from '@vercel/node';
import {photoReviewEndpoint} from '../server/photoReview.js';
export default async function handler(req:VercelRequest,res:VercelResponse){res.setHeader('Cache-Control','private, no-store');const result=await photoReviewEndpoint(req.method??'',String(req.headers.authorization??''),process.env);return res.status(result.status).json(result.body);}

