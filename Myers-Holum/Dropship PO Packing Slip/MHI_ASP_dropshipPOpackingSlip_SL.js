/**
 * @NApiVersion 2.1
 * @NScriptType Suitelet
 */
define(['N/record', 'N/file', 'N/render', 'N/xml'],
    
    (record, file, render, xml) => {
        /**
         * Defines the Suitelet script trigger point.
         * @param {Object} scriptContext
         * @param {ServerRequest} scriptContext.request - Incoming request
         * @param {ServerResponse} scriptContext.response - Suitelet response
         * @since 2015.2
         */
        const onRequest = (scriptContext) => {

            let request = scriptContext.request;
            let response = scriptContext.response;
            let requestParams = request.parameters;
            log.audit('Request Method: ' + request.method, requestParams);

            try {

                if (request.method == 'GET') {
                    
                } else if (request.method == 'POST') {

                    try {
  
                        let requestBody = request.body;
                        if (requestBody) {
                            
                            let requestBodyParsed = JSON.parse(requestBody);
                            log.debug('Request Body Parsed', requestBodyParsed);

                            let pdfFileUrl = printDropshipPOpackingSlip(requestBodyParsed);
                            let responseObj = {
                                status: 'Success',
                                pdfFileUrl
                            };

                            response.write(JSON.stringify(responseObj));
                        }
                        
                    } catch (error) {
                        
                        log.error('POST Error', error.message);

                        let responseObj = {
                            status: 'Failed',
                            errorMessage: error.message
                        };

                        response.write(JSON.stringify(responseObj));
                    }
                }

            } catch (error) {
                
                log.error('Request Error', error.message);
            }
        }

        /**
         * Defines the function to print dropship purchase order packing slip
         * @param {Object} requestBodyParsed - purchase order data
         * 
         * @returns {Number} - generated packing slip pdf file id
         * @since 2015.2
         */
        const printDropshipPOpackingSlip = (requestBodyParsed) => {

            let poId = requestBodyParsed.recId;
            let soId = requestBodyParsed.createdFromId;
            let xmlTemplateId = requestBodyParsed.xmlTemplateId;
            let pdfFolderId = requestBodyParsed.pdfFolderId;

            let xmlTemplate = file.load(xmlTemplateId);
            let xmlTemplateContents = xmlTemplate.getContents();

            log.audit('Print Dropship PO Packing Slip', 'PO ID: ' + poId + ' | SO ID: ' + soId + ' | Template File ID: ' + xmlTemplateId + ' | PDF Folder ID: ' + pdfFolderId);

            let dataSource = buildDataSource(poId, soId);
            log.audit('Custom Data Source', dataSource);

            let pdfFileUrl = createPDF(dataSource, pdfFolderId, xmlTemplateContents);
            log.audit('PDF File URL', pdfFileUrl);

            return pdfFileUrl;
        }

        /**
         * Defines the function to build dropship PO data source
         * @param {Number} poId - purchase order internal id
         * @param {Number} soId - sales order internal id
         *
         * @returns {Object} - dropship purchase order pdf data
         * @since 2015.2
         */
        const buildDataSource = (poId, soId) => {

            let soRecObj = record.load({
                type: 'salesorder',
                id: soId
            });

            //Get sales order header data
            let tranid = soRecObj.getValue('tranid');
            let otherrefnum = soRecObj.getValue('otherrefnum');
            let trandate = soRecObj.getText('trandate');
            let entity = xml.escape({xmlText:  soRecObj.getText('entity')});
            let shipmethod = soRecObj.getText('shipmethod');
            let shipaddress = xml.escape({xmlText:  soRecObj.getValue('shipaddress')});
            let billaddress = xml.escape({xmlText:  soRecObj.getValue('billaddress')});
            
            let custbody_asp_instructions = soRecObj.getValue('custbody_asp_instructions');
            let custbody_asp_ship_point = soRecObj.getValue('custbody_asp_ship_point');
            let custbody_asp_customer_required_date = soRecObj.getText('custbody_asp_customer_required_date');
            let custbody_notes = soRecObj.getValue('custbody_notes');
            
            let header_data_so = {
                tranid,
                otherrefnum,
                trandate,
                entity,
                shipmethod,
                shipaddress,
                billaddress,
                custbody_asp_instructions,
                custbody_asp_ship_point,
                custbody_asp_customer_required_date,
                custbody_notes
            };
            //Get sales order header data
            
            //Get sales order line data
            let so_lines = [];
            let soItemSublistCount = soRecObj.getLineCount('item');

            for (let x = 0; x < soItemSublistCount; x++) {

                let itemId = soRecObj.getSublistValue({sublistId: 'item', fieldId: 'item', line: x});
                let custcol_scm_customerpartnumber = soRecObj.getSublistText({sublistId: 'item', fieldId: 'custcol_scm_customerpartnumber', line: x});

                so_lines.push({
                    itemId,
                    custcol_scm_customerpartnumber
                });
            }
            log.debug('SO Lines', so_lines);
            //Get sales order line data

            let poRecObj = record.load({
                type: 'purchaseorder',
                id: poId
            });

            //Get purchase order header data
            let po_tranid = poRecObj.getValue('tranid');

            let header_data_po = {
                tranid: po_tranid
            };
            //Get purchase order header data

            //Get purchase order line data
            let po_lines = [];
            let poItemSublistCount = poRecObj.getLineCount('item');

            for (let x = 0; x < poItemSublistCount; x++) {

                let custcol_linenumber = poRecObj.getSublistValue({sublistId: 'item', fieldId: 'custcol_linenumber', line: x});
                let item = poRecObj.getSublistText({sublistId: 'item', fieldId: 'item', line: x});
                let itemId = poRecObj.getSublistValue({sublistId: 'item', fieldId: 'item', line: x});
                let description = poRecObj.getSublistValue({sublistId: 'item', fieldId: 'description', line: x});
                let quantity = poRecObj.getSublistValue({sublistId: 'item', fieldId: 'quantity', line: x});
                let units = poRecObj.getSublistText({sublistId: 'item', fieldId: 'units', line: x});
                
                let custcol_scm_customerpartnumber = '';

                let soLineIndex = so_lines.findIndex(e => e.itemId == itemId);
                if (soLineIndex != -1) {
                    
                    let soLine = so_lines[soLineIndex];
                    custcol_scm_customerpartnumber = soLine.custcol_scm_customerpartnumber;
                }
                
                po_lines.push({

                    custcol_linenumber,
                    item,
                    description,
                    custcol_scm_customerpartnumber,
                    quantity,
                    units
                });
            }
            //Get purchase order line data

            let line_data = {
                po_lines
            };

            return {

                header_data_so,
                header_data_po,
                line_data
                /* invoicePodSummaryData,
                itemFulfillmentSummaryData */
            }
        }

        /**
         * Defines the function create custom pdf file
         * @param {Object} dataSource - custom pdf data
         * @param {Number} pdfFolderId - pdf destination folder id
         * @param {String} xmlTemplateContents - pod pdf xml template
         *
         * @returns {String} - created pdf file url
         * @since 2015.2
         */
        const createPDF = (dataSource, pdfFolderId, xmlTemplateContents) => {
            
            let header_data_so = dataSource.header_data_so;
            let header_data_po = dataSource.header_data_po;
            let line_data = dataSource.line_data;
            
            let rendererObj = render.create();

            rendererObj.addCustomDataSource({
                format: render.DataSource.OBJECT,
                alias: 'header_data_so',
                data: header_data_so
            });
            rendererObj.addCustomDataSource({
                format: render.DataSource.OBJECT,
                alias: 'line_data',
                data: line_data
            });
            /* rendererObj.addCustomDataSource({
                format: render.DataSource.OBJECT,
                alias: 'invoicePodSummaryData',
                data: invoicePodSummaryData
            });
            rendererObj.addCustomDataSource({
                format: render.DataSource.OBJECT,
                alias: 'itemFulfillmentSummaryData',
                data: itemFulfillmentSummaryData
            }); */

            rendererObj.templateContent = xmlTemplateContents;
            let podPdfFileObj = rendererObj.renderAsPdf();
                podPdfFileObj.name = 'Dropship PO Packing Slip - ' + header_data_po.tranid;
                podPdfFileObj.folder = pdfFolderId;
                podPdfFileObj.isOnline = true;

            let podPdfFileId = podPdfFileObj.save();
            
            let fileObj = file.load({id: podPdfFileId});
            let fileUrl = fileObj.url;

            return fileUrl;
        }

        return {onRequest}

    });
