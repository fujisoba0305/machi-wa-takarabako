import type {VercelRequest,VercelResponse} from '@vercel/node';import {publicMapEndpoint} from '../server/publicMapEndpoint.js';
export default async function handler(req:VercelRequest,res:VercelResponse){res.setHeader('Cache-Control','no-store');const result=await publicMapEndpoint(req.method??'',req.query??{},process.env);return res.status(result.status).json(result.body);}
