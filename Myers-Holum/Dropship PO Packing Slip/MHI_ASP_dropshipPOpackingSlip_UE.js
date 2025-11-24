/**
 * @NApiVersion 2.1
 * @NScriptType UserEventScript
 */
define(['N/runtime', 'N/search'],
    
    (runtime, search) => {
        /**
         * Defines the function definition that is executed before record is loaded.
         * @param {Object} scriptContext
         * @param {Record} scriptContext.newRecord - New record
         * @param {string} scriptContext.type - Trigger type; use values from the context.UserEventType enum
         * @param {Form} scriptContext.form - Current form
         * @param {ServletRequest} scriptContext.request - HTTP request information sent from the browser for a client action only.
         * @since 2015.2
         */
        const beforeLoad = (scriptContext) => {

            let formObj = scriptContext.form;
            let recObj = scriptContext.newRecord;
            let recType = recObj.type;
            let recId = recObj.id;
            let eventType = scriptContext.type;

            try {

                log.debug('Before Load', 'Rec Type: ' + recType + ' | Rec ID: ' + recId + ' | Event: ' + eventType);

                if (recType == 'purchaseorder') {
                    
                    if (eventType == 'view') {

                        let currScriptObj = runtime.getCurrentScript();
                        let xmlTemplateId = currScriptObj.getParameter('custscript_mhi_asp_pack_slip_xml_file_id');
                        let pdfFolderId = currScriptObj.getParameter('custscript_mhi_asp_pack_slip_folder_id');

                        log.debug('Validate Parameters', 'PDF XML Template ID: ' + xmlTemplateId + ' | PDF Folder ID: ' + pdfFolderId);

                        if (xmlTemplateId && pdfFolderId) {
                            
                            let createdFromId = recObj.getValue('createdfrom');
                            log.debug('Created From ID', createdFromId);

                            if (createdFromId) {
                                
                                let boolPOdropship = isPOdropship(createdFromId);
                                if (boolPOdropship) {
                                    
                                    let buttonParams = {
                                            recType,
                                            recId,
                                            createdFromId,
                                            xmlTemplateId,
                                            pdfFolderId
                                        };

                                    formObj.clientScriptModulePath = './Client-Scripts/MHI_ASP_dropshipPOpackingSlip_CS.js';
                                    formObj.addButton({id: 'custpage_btn_print_pack_slip', label: 'Print Packing Slip', functionName: 'btn_print_pack_slip(' + JSON.stringify(buttonParams) + ')' });
                                }
                            }
                        }
                    }
                }
                
            } catch (error) {
                
                log.error('Before Load Error', error.message);
            }
        }

        /**
         * Defines the function definition that is executed before record is submitted.
         * @param {Object} scriptContext
         * @param {Record} scriptContext.newRecord - New record
         * @param {Record} scriptContext.oldRecord - Old record
         * @param {string} scriptContext.type - Trigger type; use values from the context.UserEventType enum
         * @since 2015.2
         */
        const beforeSubmit = (scriptContext) => {

        }

        /**
         * Defines the function definition that is executed after record is submitted.
         * @param {Object} scriptContext
         * @param {Record} scriptContext.newRecord - New record
         * @param {Record} scriptContext.oldRecord - Old record
         * @param {string} scriptContext.type - Trigger type; use values from the context.UserEventType enum
         * @since 2015.2
         */
        const afterSubmit = (scriptContext) => {

        }

        /**
         * Defines the function definition to check if the PO is dropship
         * @param {Number} createdFromId - internal id of the transaction the purchase order was created from
         * 
         * @returns {Boolean} - returns true if the PO is drop ship
         * @since 2015.2
         */
        const isPOdropship = (createdFromId) => {

            let boolPOdropship = false;
            let searchObj = search.create({
                type: "salesorder",
                settings:[{"name":"consolidationtype","value":"ACCTTYPE"}],
                filters:
                [
                    ["type","anyof","SalesOrd"], 
                    "AND", 
                    ["mainline","is","T"], 
                    "AND", 
                    ["internalid","anyof", createdFromId]
                ]
            });

            let searchCount = searchObj.runPaged().count;
            if (searchCount) {
                boolPOdropship = true;
            }

            return boolPOdropship;
        }

        return {beforeLoad, beforeSubmit, afterSubmit}

    });
