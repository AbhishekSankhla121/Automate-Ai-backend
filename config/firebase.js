import { initializeApp, cert } from "firebase-admin/app";
import "dotenv/config"

export const firebaseapp = initializeApp({
    credential: cert({
  "type": "service_account",
  "project_id": "fasalbazar-c1266",
  "private_key_id": process.env.PRIVATE_KEY_ID,
  "private_key": "-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQD6cEruTBN5gUUl\ntcLrPHMRv7XdPgVD8z3sV1Pi4a1utyXkYufAUNtjuQRLWZiPVtbGBYaP10AkD/VM\nYHICMdATM4zAAakyueKXF2hNo7gdfbU3Gxquf+PoIdfPFq6+4e64gDJgHVZtfrX2\nT/11o3JJICQBoqIoXvPV6RnTpRb/ZXJAJ6qgbe2XBOTTlw9/nOELEsC3fJ2Auitc\na6Kohu/5tmL32SpqQShVg//iSGGkmbr4TOhcHslic/Mo6Prp+qheEtSFoXNgLJ5s\nPfdYuCA3iYHvMwAZzI13g2tp1xFLYUc734fWNtSfCu2ldqbmk6Bim4yX3M3a6G/A\npgQ3S27JAgMBAAECggEAeeQUvEX/xogx+Qgt3iN2WCGoaQ3KL0fhEDpyxD8WFAiF\nI1M2O+a+2RsQaYIqnD1mXEwNMc5Q1ByGRg28/69x+B6Dd2J3kQ5jKCnG5N71+jiY\nbkE9a8goS2/JY2xFUfeSIm+W1SwCSFm/Q6qsEMkkE05W6ArZhO+uGyOQo++6sUOe\n6/zok8R3R5fbQkqTLiiL6/xM0qVkHW34sXX9BdcZtjV34P64TgdT/GBBrSWOGZut\n04btKt5l6KDVWrm21SA+t/BcylTSsUFfZYB19G3W9Ix+ObmPNAHP/WYdjZXGpbKO\n3j4TT9uSWLnBLA2fwbgp5kRHrARuoEDyMhTb7p/vJwKBgQD+yInqCWzJtrHLn2sq\nqxX7WtlwM0Efey6RhQkUpz0JdrozRZtAiCa1+Wt3n7fn6ZTl6WleSWlZ4kdznD7f\nnZGqCxgabBfS6cZOgQ3X7/oPQbSddV/8i2Dx04J0NgUWZUfRrMvDtEz9IkSXWDdy\nMSH1vQlyJKHtTelsXg8lu9SwowKBgQD7onFYdXsQ+aook2r55VKrVlN+9CYvmZMk\n5TIdnUmRI8VLNWvWm4QiFLqzBIs5hw/tprqquCNaeR4GJew++2fyhVcOjoX+tz0j\nmxOWb277WyDky49PQh6sbsfLfijjeuLqfbS9x9mSboxiYclMOKk0GoYeDy5BbXZq\nhO1IIPmdowKBgEId6mQ4g+mopmTv/tB4y2CKB+ks89ZmkgQjYOLiL124WMObaZmK\ne3k3u6K0aPYe0IwFUVmtdVBk/yPKRSqkajuVW3Dn4hrSnaqbpOsHlH3HEEbYQct4\no/S9bZoYtqNELyoDTHGB5YS/EsuvkdvpUiXCI6RiSz8Yu91qX0Xsg1o/AoGBALrj\nQM90IXzQEKKmKlODEE0UhlrJtfqwUuqaFwiLovHa4VMkT/1J727oemkuvMBzIU9d\n/1GABTHStovWaom0atViVvAGxloReaUSLhASnxir69hBnyQ8dU+Xz2fBQVkCEboa\ntrwky+DHnhgLjFfB1VlPQcDdgXsyczpVk214oCuFAoGAPEjpq1DfE+4PuoM8+y/k\noFNEDxQD1zhePKDFkdsnkDv+5XLiEoisg/Ji4Wk6bu5QIvg6kQrhPf6y7hm72qnw\nI7SsFUQvqO01wKiVSx3i2PzA8dVXr4dMwRwHqj9N2aw7T53Ze+l9PTatgWiu/KJv\nVGF07EVU8CtNDgu1gIMyT40=\n-----END PRIVATE KEY-----\n",
  "client_email": "firebase-adminsdk-j3l05@fasalbazar-c1266.iam.gserviceaccount.com",
  "client_id": "111157009609484246437",
  "auth_uri": "https://accounts.google.com/o/oauth2/auth",
  "token_uri": "https://oauth2.googleapis.com/token",
  "auth_provider_x509_cert_url": "https://www.googleapis.com/oauth2/v1/certs",
  "client_x509_cert_url": "https://www.googleapis.com/robot/v1/metadata/x509/firebase-adminsdk-j3l05%40fasalbazar-c1266.iam.gserviceaccount.com",
  "universe_domain": "googleapis.com"
})
});