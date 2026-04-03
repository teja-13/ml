import axios from "axios";
import FormData from "form-data";
import fs from "fs";

export async function analyzeWithML(filePath, jobDescription) {
  const formData = new FormData();
  formData.append("file", fs.createReadStream(filePath));
  formData.append("job_description", jobDescription);

  const response = await axios.post(process.env.ML_SERVICE_URL, formData, {
    headers: formData.getHeaders(),
    maxBodyLength: Infinity,
    timeout: 30000,
  });

  return response.data;
}
