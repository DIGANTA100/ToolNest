import { imageJobs } from '@/lib/image/jobs';
import { serve } from './protocol';

serve(imageJobs);
