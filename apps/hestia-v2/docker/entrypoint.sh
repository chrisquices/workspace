#!/bin/bash
chmod -R 777 /var/www/html/data
chmod -R 777 /var/www/html/downloads
chmod -R 777 /var/www/html/storage
exec apache2-foreground
