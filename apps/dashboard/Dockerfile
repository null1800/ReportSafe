FROM nginx:1.27-alpine AS runner
COPY apps/dashboard/nginx.conf /etc/nginx/conf.d/default.conf
COPY apps/dashboard/dist /usr/share/nginx/html
EXPOSE 80
